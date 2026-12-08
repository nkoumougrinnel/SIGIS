"""F20 import des étudiants existants, F24 dossier étudiant."""
from datetime import date

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from comptes.models import Role, Utilisateur
from scolarite.models import Etudiant, Inscription, Section
from structure.models import EC, UE, Composante, Specialite

pytestmark = pytest.mark.django_db

ENTETE = "matricule;nom;prenoms;date_naissance;email;telephone;niveau;specialite\n"
LIGNE_OK = "25T014;MBARGA ONANA;Aïcha Laure;2007-06-04;aicha.mbarga@exemple.cm;677451209;2;TC\n"
LIGNE_OK_2 = "24T049;FOUDA ATANGANA;Clarisse Josiane;12/01/2006;clarisse.fouda@exemple.cm;;3;IR\n"


@pytest.fixture
def scolarite(creer_utilisateur):
    return creer_utilisateur(Role.SCOLARITE)


@pytest.fixture
def programme_itt2_itt3(db):
    """Une UE par semestre utile : S3 TC, S4 IR, S5 IR."""
    tc, ir = Specialite.objects.get(code="TC"), Specialite.objects.get(code="IR")
    for code, specialite, semestre in [("IT31", tc, 3), ("IT41", ir, 4), ("IT51", ir, 5)]:
        ue = UE.objects.create(code=code, specialite=specialite, semestre=semestre, categorie="FONDAMENTALE", credits=5, valide_a=10)
        ec = EC.objects.create(ue=ue, code=f"{code}1", intitule=f"EC {code}", note_minimale=10)
        Composante.objects.create(ec=ec, type="NOTE", poids=100)


def _csv(contenu, nom="etudiants.csv"):
    return SimpleUploadedFile(nom, contenu.encode("utf-8"), content_type="text/csv")


def _importer(client, contenu, apercu=False):
    url = "/api/v1/etudiants/import/" + ("?apercu=true" if apercu else "")
    return client.post(url, {"fichier": _csv(contenu)}, format="multipart")


@pytest.fixture
def etudiant(creer_utilisateur, annee_active):
    utilisateur = creer_utilisateur(Role.ETUDIANT, nom="MBARGA ONANA", prenoms="Aïcha Laure", email="aicha.mbarga@exemple.cm")
    etudiant = Etudiant.objects.create(utilisateur=utilisateur, matricule="25T014", date_naissance=date(2007, 6, 4))
    tc = Specialite.objects.get(code="TC")
    classe = Section.objects.create(annee=annee_active, niveau=1, specialite=tc, type="CLASSE", nom="A")
    Inscription.objects.create(etudiant=etudiant, annee=annee_active, niveau=1, specialite=tc, classe=classe)
    return etudiant


# --- Import (F20) ----------------------------------------------------------


def test_apercu_de_l_import_n_ecrit_rien(client_de, scolarite, annee_active, programme_itt2_itt3):
    reponse = _importer(client_de(scolarite), ENTETE + LIGNE_OK + LIGNE_OK_2, apercu=True)

    assert reponse.status_code == 200
    donnees = reponse.json()
    assert donnees["apercu"] is True
    assert donnees["valides"] == 2
    assert [ligne["ligne"] for ligne in donnees["lignes"]] == [2, 3]
    assert not Etudiant.objects.exists()


def test_import_confirme_cree_comptes_fiches_et_inscriptions(client, client_de, scolarite, annee_active, programme_itt2_itt3):
    reponse = _importer(client_de(scolarite), ENTETE + LIGNE_OK + LIGNE_OK_2)

    assert reponse.status_code == 201
    aicha = Etudiant.objects.get(matricule="25T014")
    assert aicha.utilisateur.role == Role.ETUDIANT
    assert aicha.utilisateur.mdp_provisoire is True
    inscription = aicha.inscriptions.get()
    assert (inscription.annee, inscription.niveau, inscription.statut) == (annee_active, 2, "PROPOSEE")
    # ITT2 en tronc commun : S3 seulement ; ITT3 IR : S5 IR.
    assert list(inscription.lignes.values_list("ec__code", flat=True)) == ["IT311"]
    clarisse = Etudiant.objects.get(matricule="24T049")
    assert clarisse.date_naissance == date(2006, 1, 12)
    assert list(clarisse.inscriptions.get().lignes.values_list("ec__code", flat=True)) == ["IT511"]
    # Le mot de passe provisoire renvoyé permet de se connecter par matricule.
    provisoire = reponse.json()["lignes"][0]["mot_de_passe_provisoire"]
    client.credentials()
    assert client.post("/api/v1/auth/token/", {"identifiant": "25T014", "mot_de_passe": provisoire}).status_code == 200


def test_import_colonnes_manquantes_400(client_de, scolarite, annee_active):
    reponse = _importer(client_de(scolarite), "matricule;nom\n25T014;MBARGA\n")

    assert reponse.status_code == 400
    assert reponse.json()["code"] == "colonnes_manquantes"


@pytest.mark.parametrize(
    "ligne",
    [
        "25-014;MBARGA;Aïcha;2007-06-04;a@exemple.cm;;2;TC\n",  # matricule
        "25T015;MBARGA;Aïcha;2007-06-04;pas-un-email;;2;TC\n",  # e-mail
        "25T015;MBARGA;Aïcha;04-06;a@exemple.cm;;2;TC\n",  # date
        "25T015;MBARGA;Aïcha;2007-06-04;a@exemple.cm;;1;TC\n",  # niveau 1 : par l'admission
        "25T015;MBARGA;Aïcha;2007-06-04;a@exemple.cm;;3;TC\n",  # niveau 3 sans spécialité
        "25T014;MBARGA;Aïcha;2007-06-04;a@exemple.cm;;2;TC\n",  # matricule en double dans le fichier
    ],
)
def test_import_tout_ou_rien_une_ligne_fausse_bloque(client_de, scolarite, annee_active, ligne):
    api = client_de(scolarite)

    apercu = _importer(api, ENTETE + LIGNE_OK + ligne, apercu=True)
    confirmation = _importer(api, ENTETE + LIGNE_OK + ligne)

    assert apercu.status_code == 200
    assert apercu.json()["lignes"][1]["valide"] is False
    assert confirmation.status_code == 400
    assert list(confirmation.json()["erreurs"]) == ["ligne_3"]
    assert not Etudiant.objects.exists()
    assert not Utilisateur.objects.filter(role=Role.ETUDIANT).exists()


def test_import_sans_annee_active_409(client_de, scolarite):
    assert _importer(client_de(scolarite), ENTETE + LIGNE_OK).status_code == 409


@pytest.mark.parametrize("role", [Role.ADMIN, Role.ENSEIGNANT, Role.ETUDIANT, Role.CANDIDAT])
def test_import_et_dossiers_reserves_a_la_scolarite(client_de, creer_utilisateur, etudiant, role):
    api = client_de(creer_utilisateur(role))

    assert _importer(api, ENTETE + LIGNE_OK_2).status_code == 403
    assert api.get("/api/v1/etudiants/").status_code == 403
    assert api.get(f"/api/v1/etudiants/{etudiant.id}/").status_code == 403


# --- Dossier étudiant (F24) ------------------------------------------------


def test_recherche_d_un_etudiant(client_de, scolarite, etudiant):
    api = client_de(scolarite)

    reponse = api.get("/api/v1/etudiants/?q=mbarga")

    assert reponse.status_code == 200
    resultat = reponse.json()["results"][0]
    assert resultat["matricule"] == "25T014"
    assert resultat["nom_complet"] == "MBARGA ONANA Aïcha Laure"
    assert resultat["inscription"]["classe"] == "A"
    assert api.get("/api/v1/etudiants/?q=25T014").json()["count"] == 1
    assert api.get("/api/v1/etudiants/?niveau=1").json()["count"] == 1
    assert api.get("/api/v1/etudiants/?niveau=2").json()["count"] == 0
    section = etudiant.inscriptions.get().classe
    assert api.get(f"/api/v1/etudiants/?section={section.id}").json()["count"] == 1


def test_dossier_etudiant(client_de, scolarite, etudiant):
    reponse = client_de(scolarite).get(f"/api/v1/etudiants/{etudiant.id}/")

    assert reponse.status_code == 200
    donnees = reponse.json()
    assert donnees["date_naissance"] == "2007-06-04"
    assert donnees["inscriptions"][0]["annee"] == "2026-2027"
    assert donnees["inscriptions"][0]["statut"] == "PROPOSEE"
    assert donnees["historique"][0]["action"] == "création"
    assert donnees["pieces"] == []
    assert [r["semestre"] for r in donnees["resultats"]] == [1, 2]


def test_connexion_par_matricule_inconnu_401(client, etudiant):
    reponse = client.post("/api/v1/auth/token/", {"identifiant": "99T999", "mot_de_passe": "x"})

    assert reponse.status_code == 401
