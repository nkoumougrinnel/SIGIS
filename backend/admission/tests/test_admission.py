"""F19, F06, F07, F08 : code d'accès, compte candidat, dossier et pièces, examen, validation."""
import re
from datetime import date, timedelta

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone

from admission.models import Candidature, Piece, VagueAdmission
from comptes.models import Role, Utilisateur
from conftest import MOT_DE_PASSE
from scolarite.models import Etudiant, Inscription, prochain_matricule
from structure.models import Parametre

pytestmark = pytest.mark.django_db

CLES_ERREUR = {"code", "detail", "erreurs"}
TYPES = ["PIECE_IDENTITE", "ACTE_NAISSANCE", "DIPLOME", "PHOTO"]
PDF = b"%PDF-1.4\n%demo\n"


@pytest.fixture
def vague(annee_active):
    maintenant = timezone.now()
    return VagueAdmission.objects.create(
        annee=annee_active, code_acces="ADM-7K4Q-29", debut=maintenant - timedelta(days=1), fin=maintenant + timedelta(days=10)
    )


@pytest.fixture
def scolarite(creer_utilisateur):
    return creer_utilisateur(Role.SCOLARITE, nom="BIYONG", prenoms="Ruth")


@pytest.fixture
def creer_candidature(creer_utilisateur, vague):
    """Candidature dans un statut donné, avec ses 4 pièces si demandé."""

    def _creer(statut=Candidature.Statut.BROUILLON, pieces=False, avis=Piece.Avis.A_VERIFIER, **champs):
        champs.setdefault("nom", "ABENA MEKONGO")
        champs.setdefault("prenoms", "Christelle Danielle")
        candidat = creer_utilisateur(Role.CANDIDAT, **champs)
        candidature = Candidature.objects.create(
            utilisateur=candidat, vague=vague, date_naissance=date(2007, 3, 12), statut=statut
        )
        if pieces:
            for type_ in TYPES:
                Piece.objects.create(
                    candidature=candidature, type=type_, avis=avis, fichier=SimpleUploadedFile(f"{type_}.pdf", PDF)
                )
        return candidature

    return _creer


def _fichier(nom="identite.pdf", contenu=PDF):
    return SimpleUploadedFile(nom, contenu, content_type="application/pdf")


NOUVEAU_CANDIDAT = {
    "code_acces": "ADM-7K4Q-29",
    "nom": "ABENA MEKONGO",
    "prenoms": "Christelle Danielle",
    "date_naissance": "2007-03-12",
    "telephone": "699123456",
    "email": "christelle.abena@exemple.cm",
    "mot_de_passe": "motdepasse-solide",
}


# --- Vague et code d'accès (F19) ------------------------------------------


def test_etat_public_de_la_vague_sans_le_code(client, vague):
    reponse = client.get("/api/v1/admission/vague/")

    assert reponse.status_code == 200
    assert set(reponse.json()) == {"annee", "ouverte", "fin"}
    assert reponse.json()["ouverte"] is True
    assert "ADM-7K4Q-29" not in reponse.content.decode()


def test_scolarite_voit_et_regenere_le_code(client, client_de, scolarite, vague):
    api = client_de(scolarite)

    assert api.get("/api/v1/admission/vague/code/").json()["code"] == "ADM-7K4Q-29"
    reponse = api.post("/api/v1/admission/vague/code/regenerer/")

    assert reponse.status_code == 200
    nouveau = reponse.json()["code"]
    assert nouveau != "ADM-7K4Q-29"
    assert re.fullmatch(r"ADM-[A-Z0-9]{4}-\d{2}", nouveau)
    client.credentials()
    # L'ancien code ne fonctionne plus, le nouveau oui (RG-ADM-07).
    assert client.post("/api/v1/admission/comptes/", NOUVEAU_CANDIDAT).status_code == 400
    assert client.post("/api/v1/admission/comptes/", {**NOUVEAU_CANDIDAT, "code_acces": nouveau}).status_code == 201


def test_scolarite_desactive_le_code(client_de, scolarite, vague):
    reponse = client_de(scolarite).patch("/api/v1/admission/vague/code/", {"active": False}, format="json")

    assert reponse.status_code == 200
    assert reponse.json()["ouverte"] is False


def test_scolarite_cree_la_vague(client_de, scolarite, annee_active):
    corps = {"debut": "2026-12-01T00:00:00+01:00", "fin": "2026-12-31T23:59:00+01:00"}

    reponse = client_de(scolarite).patch("/api/v1/admission/vague/code/", corps, format="json")

    assert reponse.status_code == 200
    assert reponse.json()["annee"] == annee_active.id
    assert re.fullmatch(r"ADM-[A-Z0-9]{4}-\d{2}", reponse.json()["code"])


@pytest.mark.parametrize("role", [Role.ADMIN, Role.ENSEIGNANT, Role.CANDIDAT, Role.ETUDIANT])
def test_code_reserve_a_la_scolarite(client_de, creer_utilisateur, vague, role):
    api = client_de(creer_utilisateur(role))

    assert api.get("/api/v1/admission/vague/code/").status_code == 403
    assert api.post("/api/v1/admission/vague/code/regenerer/").status_code == 403


# --- Compte candidat (F06, RG-ADM-07) --------------------------------------


def test_creation_du_compte_candidat(client, vague):
    reponse = client.post("/api/v1/admission/comptes/", NOUVEAU_CANDIDAT)

    assert reponse.status_code == 201
    assert set(reponse.json()) == {"access", "refresh"}
    candidat = Utilisateur.objects.get(email="christelle.abena@exemple.cm")
    assert candidat.role == Role.CANDIDAT
    assert candidat.candidatures.get().statut == Candidature.Statut.BROUILLON


@pytest.mark.parametrize("cas", ["desactive", "hors_periode", "avant_periode", "faux"])
def test_T_AZ_10_code_desactive_ou_hors_periode(client, vague, cas):
    maintenant = timezone.now()
    if cas == "desactive":
        vague.active = False
    elif cas == "hors_periode":
        vague.debut, vague.fin = maintenant - timedelta(days=10), maintenant - timedelta(days=1)
    elif cas == "avant_periode":
        vague.debut, vague.fin = maintenant + timedelta(days=1), maintenant + timedelta(days=10)
    vague.save()
    corps = {**NOUVEAU_CANDIDAT, "code_acces": "ADM-FAUX-00" if cas == "faux" else vague.code_acces}

    reponse = client.post("/api/v1/admission/comptes/", corps)

    assert reponse.status_code == 400
    # Message unique, sans dire lequel (docs/api.md).
    assert reponse.json()["erreurs"] == {"code_acces": ["Code d'accès invalide ou admission fermée."]}
    assert not Utilisateur.objects.filter(email=NOUVEAU_CANDIDAT["email"]).exists()


def test_creation_compte_email_deja_utilise_400(client, vague, creer_utilisateur):
    creer_utilisateur(email="christelle.abena@exemple.cm")

    reponse = client.post("/api/v1/admission/comptes/", NOUVEAU_CANDIDAT)

    assert reponse.status_code == 400
    assert list(reponse.json()["erreurs"]) == ["email"]


# --- Dossier du candidat (F06) ---------------------------------------------


def test_le_candidat_voit_son_dossier(client_de, creer_candidature):
    candidature = creer_candidature(pieces=True)

    reponse = client_de(candidature.utilisateur).get("/api/v1/candidatures/moi/")

    assert reponse.status_code == 200
    donnees = reponse.json()
    assert donnees["statut"] == "BROUILLON"
    assert [p["type"] for p in donnees["pieces"]] == TYPES
    assert donnees["pieces"][0]["avis"] == "A_VERIFIER"
    assert donnees["pieces_attendues"] == TYPES


def test_le_candidat_complete_son_identite(client_de, creer_candidature):
    candidature = creer_candidature()

    reponse = client_de(candidature.utilisateur).patch(
        "/api/v1/candidatures/moi/", {"telephone": "677451209", "date_naissance": "2007-03-13"}, format="json"
    )

    assert reponse.status_code == 200
    assert reponse.json()["telephone"] == "677451209"
    assert reponse.json()["date_naissance"] == "2007-03-13"


def test_modifier_un_dossier_soumis_409(client_de, creer_candidature):
    candidature = creer_candidature(statut=Candidature.Statut.SOUMIS)

    reponse = client_de(candidature.utilisateur).patch("/api/v1/candidatures/moi/", {"telephone": "1"}, format="json")

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "dossier_verrouille"


def test_deposer_une_piece(client_de, creer_candidature):
    candidature = creer_candidature()

    reponse = client_de(candidature.utilisateur).post(
        "/api/v1/candidatures/moi/pieces/", {"type": "PIECE_IDENTITE", "fichier": _fichier()}, format="multipart"
    )

    assert reponse.status_code == 201
    assert reponse.json()["avis"] == "A_VERIFIER"
    assert candidature.pieces.get().nom_original == "identite.pdf"


@pytest.mark.parametrize(
    "corps, champ",
    [
        ({"type": "PIECE_IDENTITE", "fichier": ("identite.exe", PDF)}, "fichier"),
        ({"type": "INCONNU", "fichier": ("identite.pdf", PDF)}, "type"),
        ({"type": "PIECE_IDENTITE", "fichier": ("gros.pdf", b"0" * (1024 * 1024 + 1))}, "fichier"),
    ],
)
def test_piece_refusee_format_type_ou_taille_400(client_de, creer_candidature, corps, champ):
    Parametre.objects.filter(cle="pieces_taille_max_mo").update(valeur="1")
    candidature = creer_candidature()
    nom, contenu = corps["fichier"]

    reponse = client_de(candidature.utilisateur).post(
        "/api/v1/candidatures/moi/pieces/", {"type": corps["type"], "fichier": _fichier(nom, contenu)}, format="multipart"
    )

    assert reponse.status_code == 400
    assert list(reponse.json()["erreurs"]) == [champ]


def test_deposer_ou_retirer_une_piece_dossier_verrouille_409(client_de, creer_candidature):
    candidature = creer_candidature(statut=Candidature.Statut.SOUMIS, pieces=True)
    api = client_de(candidature.utilisateur)
    piece = candidature.pieces.first()

    assert api.post(
        "/api/v1/candidatures/moi/pieces/", {"type": "PHOTO", "fichier": _fichier()}, format="multipart"
    ).status_code == 409
    assert api.delete(f"/api/v1/candidatures/moi/pieces/{piece.id}/").status_code == 409


def test_retirer_une_piece(client_de, creer_candidature):
    candidature = creer_candidature(pieces=True)
    piece = candidature.pieces.first()

    reponse = client_de(candidature.utilisateur).delete(f"/api/v1/candidatures/moi/pieces/{piece.id}/")

    assert reponse.status_code == 204
    assert candidature.pieces.count() == 3


def test_retirer_la_piece_d_un_autre_404(client_de, creer_candidature):
    autre = creer_candidature(pieces=True)
    moi = creer_candidature()

    reponse = client_de(moi.utilisateur).delete(f"/api/v1/candidatures/moi/pieces/{autre.pieces.first().id}/")

    assert reponse.status_code == 404
    assert autre.pieces.count() == 4


def test_soumettre_sans_toutes_les_pieces_409(client_de, creer_candidature):
    candidature = creer_candidature()

    reponse = client_de(candidature.utilisateur).post("/api/v1/candidatures/moi/soumettre/")

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "piece_obligatoire_manquante"


def test_soumettre_le_dossier(client_de, creer_candidature):
    candidature = creer_candidature(pieces=True)

    reponse = client_de(candidature.utilisateur).post("/api/v1/candidatures/moi/soumettre/")

    assert reponse.status_code == 200
    assert reponse.json()["statut"] == "SOUMIS"
    assert reponse.json()["soumise_le"] is not None


def test_T_AZ_07_candidat_ouvre_la_piece_d_un_autre(client_de, creer_candidature):
    autre = creer_candidature(pieces=True)
    moi = creer_candidature(pieces=True)
    api = client_de(moi.utilisateur)

    reponse = api.get(f"/api/v1/pieces/{autre.pieces.first().id}/fichier/")

    assert reponse.status_code == 403
    assert set(reponse.json()) == CLES_ERREUR
    # Sa propre pièce s'ouvre.
    propre = api.get(f"/api/v1/pieces/{moi.pieces.first().id}/fichier/")
    assert propre.status_code == 200
    assert b"".join(propre.streaming_content) == PDF


def test_la_scolarite_ouvre_toutes_les_pieces(client_de, scolarite, creer_candidature):
    candidature = creer_candidature(pieces=True)

    assert client_de(scolarite).get(f"/api/v1/pieces/{candidature.pieces.first().id}/fichier/").status_code == 200


@pytest.mark.parametrize("role", [Role.ETUDIANT, Role.ENSEIGNANT, Role.ADMIN])
def test_autres_roles_n_ouvrent_pas_les_pieces(client_de, creer_utilisateur, creer_candidature, role):
    candidature = creer_candidature(pieces=True)

    assert client_de(creer_utilisateur(role)).get(f"/api/v1/pieces/{candidature.pieces.first().id}/fichier/").status_code == 403


@pytest.mark.parametrize("role", [Role.ETUDIANT, Role.SCOLARITE, Role.ADMIN])
def test_mon_dossier_reserve_au_candidat(client_de, creer_utilisateur, role):
    assert client_de(creer_utilisateur(role)).get("/api/v1/candidatures/moi/").status_code == 403


# --- Examen par la scolarité (F07, F08) ------------------------------------


def test_liste_des_dossiers_filtree_et_recherche(client_de, scolarite, creer_candidature):
    creer_candidature(statut=Candidature.Statut.SOUMIS, pieces=True)
    creer_candidature(statut=Candidature.Statut.SOUMIS, nom="OWONA NDI", prenoms="Kevin Junior")
    creer_candidature(statut=Candidature.Statut.BROUILLON, nom="NKOLO", prenoms="Sandrine")
    api = client_de(scolarite)

    reponse = api.get("/api/v1/candidatures/?statut=SOUMIS")

    assert reponse.json()["count"] == 2
    assert api.get("/api/v1/candidatures/?statut=SOUMIS&q=abena").json()["results"][0]["nb_pieces"] == 4


@pytest.mark.parametrize("role", [Role.CANDIDAT, Role.ETUDIANT, Role.ENSEIGNANT, Role.ADMIN])
def test_examen_reserve_a_la_scolarite(client_de, creer_utilisateur, creer_candidature, role):
    candidature = creer_candidature(statut=Candidature.Statut.SOUMIS, pieces=True)
    api = client_de(creer_utilisateur(role))

    assert api.get("/api/v1/candidatures/").status_code == 403
    assert api.get(f"/api/v1/candidatures/{candidature.id}/").status_code == 403
    assert api.post(f"/api/v1/candidatures/{candidature.id}/examiner/").status_code == 403
    assert api.post(f"/api/v1/candidatures/{candidature.id}/valider/").status_code == 403


def test_examiner_un_dossier_soumis(client_de, scolarite, creer_candidature):
    candidature = creer_candidature(statut=Candidature.Statut.SOUMIS, pieces=True)

    reponse = client_de(scolarite).post(f"/api/v1/candidatures/{candidature.id}/examiner/")

    assert reponse.status_code == 200
    assert reponse.json()["statut"] == "EN_EXAMEN"
    assert [e["statut"] for e in reponse.json()["historique"]] == ["SOUMIS", "EN_EXAMEN"]
    assert reponse.json()["historique"][-1]["par"] == "BIYONG Ruth"


def test_examiner_un_dossier_non_soumis_409(client_de, scolarite, creer_candidature):
    candidature = creer_candidature()

    assert client_de(scolarite).post(f"/api/v1/candidatures/{candidature.id}/examiner/").status_code == 409


def test_avis_sur_une_piece(client_de, scolarite, creer_candidature):
    candidature = creer_candidature(statut=Candidature.Statut.EN_EXAMEN, pieces=True)
    piece = candidature.pieces.get(type="PHOTO")
    api = client_de(scolarite)
    url = f"/api/v1/candidatures/{candidature.id}/pieces/{piece.id}/"

    sans_motif = api.patch(url, {"avis": "NON_CONFORME"}, format="json")
    avec_motif = api.patch(url, {"avis": "NON_CONFORME", "motif": "Photo floue."}, format="json")

    assert sans_motif.status_code == 400
    assert list(sans_motif.json()["erreurs"]) == ["motif"]
    assert avec_motif.status_code == 200
    piece.refresh_from_db()
    assert (piece.avis, piece.motif) == ("NON_CONFORME", "Photo floue.")


def test_avis_sur_une_piece_hors_examen_409(client_de, scolarite, creer_candidature):
    candidature = creer_candidature(statut=Candidature.Statut.SOUMIS, pieces=True)
    piece = candidature.pieces.first()

    reponse = client_de(scolarite).patch(
        f"/api/v1/candidatures/{candidature.id}/pieces/{piece.id}/", {"avis": "CONFORME"}, format="json"
    )

    assert reponse.status_code == 409


def test_valider_avec_une_piece_non_conforme_409(client_de, scolarite, creer_candidature):
    candidature = creer_candidature(statut=Candidature.Statut.EN_EXAMEN, pieces=True, avis=Piece.Avis.CONFORME)
    candidature.pieces.filter(type="PHOTO").update(avis=Piece.Avis.NON_CONFORME, motif="Floue")

    reponse = client_de(scolarite).post(f"/api/v1/candidatures/{candidature.id}/valider/")

    assert reponse.status_code == 409
    assert not Etudiant.objects.exists()


def test_valider_un_dossier_non_en_examen_409(client_de, scolarite, creer_candidature):
    candidature = creer_candidature(statut=Candidature.Statut.SOUMIS, pieces=True, avis=Piece.Avis.CONFORME)

    assert client_de(scolarite).post(f"/api/v1/candidatures/{candidature.id}/valider/").status_code == 409


def test_valider_cree_etudiant_matricule_et_inscription_proposee(client, client_de, scolarite, creer_candidature, programme_s1):
    """F08 · RG-ADM-04, RG-ADM-05, docs/uml/03-sequences.md (une seule transaction)."""
    candidature = creer_candidature(statut=Candidature.Statut.EN_EXAMEN, pieces=True, avis=Piece.Avis.CONFORME)

    reponse = client_de(scolarite).post(f"/api/v1/candidatures/{candidature.id}/valider/")

    assert reponse.status_code == 201
    donnees = reponse.json()
    etudiant = Etudiant.objects.get()
    assert donnees["etudiant"] == {
        "id": etudiant.id,
        "matricule": etudiant.matricule,
        "nom": "ABENA MEKONGO",
        "prenoms": "Christelle Danielle",
    }
    assert donnees["inscription"]["statut"] == "PROPOSEE"
    assert donnees["inscription"]["niveau"] == 1
    candidature.refresh_from_db()
    assert candidature.statut == Candidature.Statut.VALIDE
    assert candidature.etudiant == etudiant
    assert etudiant.utilisateur.role == Role.ETUDIANT
    # RG-INS-02 : EC du programme du niveau 1 en tronc commun (extrait S1 du fixture).
    inscription = Inscription.objects.get()
    assert inscription.specialite.code == "TC"
    assert sorted(inscription.lignes.values_list("ec__code", flat=True)) == ["IT111", "IT112", "IT152"]
    # L'étudiant se connecte avec son matricule (F01).
    client.credentials()
    connexion = client.post("/api/v1/auth/token/", {"identifiant": etudiant.matricule.lower(), "mot_de_passe": MOT_DE_PASSE})
    assert connexion.status_code == 200
    assert connexion.json()["utilisateur"]["role"] == "ETUDIANT"


def test_T_CAL_13_matricule(client_de, scolarite, creer_candidature, monkeypatch):
    """Validation en 2026 : 26 + lettre majuscule + 3 chiffres (ex. 26K014), unique."""
    monkeypatch.setattr("admission.models.timezone.localdate", lambda: date(2026, 12, 8))
    api = client_de(scolarite)
    matricules = []
    for i in range(3):
        candidature = creer_candidature(
            statut=Candidature.Statut.EN_EXAMEN, pieces=True, avis=Piece.Avis.CONFORME, email=f"c{i}@exemple.cm"
        )
        matricules.append(api.post(f"/api/v1/candidatures/{candidature.id}/valider/").json()["etudiant"]["matricule"])

    for matricule in matricules:
        assert re.fullmatch(r"26[A-Z]\d{3}", matricule)
    assert len(set(matricules)) == 3
    # Jamais réattribué : le suivant dépasse le plus grand numéro existant de l'année.
    assert prochain_matricule(2026) not in matricules


def test_matricule_immuable(creer_utilisateur):
    etudiant = Etudiant.objects.create(utilisateur=creer_utilisateur(Role.ETUDIANT), matricule="26T001", date_naissance=date(2007, 1, 1))
    etudiant.matricule = "26T002"

    with pytest.raises(ValueError):
        etudiant.save()


def test_rejeter_avec_motif(client_de, scolarite, creer_candidature):
    candidature = creer_candidature(statut=Candidature.Statut.EN_EXAMEN, pieces=True)
    api = client_de(scolarite)

    sans_motif = api.post(f"/api/v1/candidatures/{candidature.id}/rejeter/", {}, format="json")
    avec_motif = api.post(f"/api/v1/candidatures/{candidature.id}/rejeter/", {"motif": "Diplôme non reconnu."}, format="json")

    assert sans_motif.status_code == 400
    assert list(sans_motif.json()["erreurs"]) == ["motif"]
    assert avec_motif.status_code == 200
    assert avec_motif.json()["statut"] == "REJETE"
    # RG-ADM-03 : le motif est visible par le candidat.
    assert client_de(candidature.utilisateur).get("/api/v1/candidatures/moi/").json()["motif"] == "Diplôme non reconnu."


def test_complement_demande_puis_redepot(client_de, scolarite, creer_candidature):
    candidature = creer_candidature(statut=Candidature.Statut.EN_EXAMEN, pieces=True)
    photo = candidature.pieces.get(type="PHOTO")

    reponse = client_de(scolarite).post(
        f"/api/v1/candidatures/{candidature.id}/demander-complement/", {"motif": "Photo floue."}, format="json"
    )
    assert reponse.status_code == 200
    assert reponse.json()["statut"] == "COMPLEMENT_DEMANDE"

    # Le candidat remplace la pièce puis soumet à nouveau (docs/uml/04-etats.md).
    api = client_de(candidature.utilisateur)
    assert api.delete(f"/api/v1/candidatures/moi/pieces/{photo.id}/").status_code == 204
    assert api.post(
        "/api/v1/candidatures/moi/pieces/", {"type": "PHOTO", "fichier": _fichier("photo.jpg")}, format="multipart"
    ).status_code == 201
    assert api.post("/api/v1/candidatures/moi/soumettre/").json()["statut"] == "SOUMIS"


def test_demander_un_complement_sans_motif_400(client_de, scolarite, creer_candidature):
    candidature = creer_candidature(statut=Candidature.Statut.EN_EXAMEN)

    reponse = client_de(scolarite).post(f"/api/v1/candidatures/{candidature.id}/demander-complement/", {}, format="json")

    assert reponse.status_code == 400
