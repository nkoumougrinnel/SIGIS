"""F10, F11, F12 : saisie, soumission, publication, correction ; T-CAL-09, T-AZ-01 à 06, 12, 13."""
from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone

from comptes.models import Role
from notes.models import CorrectionNote, Note
from resultats.services import resultats_semestre
from scolarite.models import Affectation, LigneInscription

pytestmark = pytest.mark.django_db

CLES_ERREUR = {"code", "detail", "erreurs"}


def ligne(etudiant, ec):
    return LigneInscription.objects.get(inscription__etudiant=etudiant, ec=ec)


def url_feuille(affectation):
    return f"/api/v1/affectations/{affectation.id}/notes/"


def saisir(client, affectation, type_, notes):
    return client.put(url_feuille(affectation), {"type": type_, "notes": notes}, format="json")


def saisir_tout(client, c, affectation, type_, valeurs):
    """Saisit une valeur par étudiant de la classe A (e1, e2, e3) pour l'EC de l'affectation."""
    notes = [
        {"ligne": ligne(c[e], affectation.ec).id, "valeur": v, "absent": v is None}
        for e, v in zip(("e1", "e2", "e3"), valeurs)
    ]
    return saisir(client, affectation, type_, notes)


@pytest.fixture
def scolarite(creer_utilisateur):
    return creer_utilisateur(Role.SCOLARITE, nom="BIYONG", prenoms="Ruth")


# --- Feuille de saisie (F10) ------------------------------------------------


def test_feuille_de_saisie_du_titulaire(client_de, classe_itt1):
    c = classe_itt1

    reponse = client_de(c["titulaire"]).get(url_feuille(c["aff_analyse_A"]) + "?type=SN")

    assert reponse.status_code == 200
    donnees = reponse.json()
    assert donnees["periode"]["ouverte"] is True
    assert donnees["ponderation"] == {"CC": 20, "TP": 20, "SN": 60}
    assert donnees["statut"] is None
    assert donnees["effectif"] == 3
    assert [l["matricule"] for l in donnees["lignes"]] == ["25F008", "25K027", "25T014"]
    assert donnees["lignes"][0] == {
        "ligne": ligne(c["e3"], c["IT111"]).id,
        "matricule": "25F008",
        "nom": "FOUDA ATANGANA Clarisse",
        "valeur": None,
        "absent": False,
        "statut": None,
    }


def test_feuille_du_groupe_de_tp_limitee_au_groupe(client_de, classe_itt1):
    c = classe_itt1

    reponse = client_de(c["encadrant_g1"]).get(url_feuille(c["aff_analyse_G1"]) + "?type=TP")

    assert reponse.status_code == 200
    assert [l["matricule"] for l in reponse.json()["lignes"]] == ["25K027", "25T014"]


def test_enregistrer_un_brouillon(client_de, classe_itt1):
    c = classe_itt1

    reponse = saisir_tout(client_de(c["titulaire"]), c, c["aff_analyse_A"], "SN", [13.75, "12.5", None])

    assert reponse.status_code == 200
    assert reponse.json()["statut"] == "BROUILLON"
    assert reponse.json()["saisies"] == 3
    note = Note.objects.get(ligne=ligne(c["e1"], c["IT111"]), type="SN")
    assert (note.valeur, note.absent, note.statut, note.saisie_par) == (Decimal("13.75"), False, "BROUILLON", c["titulaire"])
    absente = Note.objects.get(ligne=ligne(c["e3"], c["IT111"]), type="SN")
    assert (absente.valeur, absente.absent) == (None, True)


def test_reenregistrer_un_brouillon_le_met_a_jour(client_de, classe_itt1):
    c = classe_itt1
    api = client_de(c["titulaire"])
    saisir_tout(api, c, c["aff_analyse_A"], "SN", [10, 11, 12])

    saisir(api, c["aff_analyse_A"], "SN", [{"ligne": ligne(c["e1"], c["IT111"]).id, "valeur": 15}])

    assert Note.objects.get(ligne=ligne(c["e1"], c["IT111"]), type="SN").valeur == Decimal("15")
    assert Note.objects.filter(type="SN").count() == 3


def test_T_CAL_09_saisies_refusees(client_de, classe_itt1):
    """Saisies 20,5 ; -1 ; 12,555 : les trois refusées, rien n'est enregistré."""
    c = classe_itt1

    reponse = saisir_tout(client_de(c["titulaire"]), c, c["aff_analyse_A"], "SN", [20.5, -1, 12.555])

    assert reponse.status_code == 400
    donnees = reponse.json()
    assert donnees["code"] == "notes_invalides"
    assert donnees["detail"] == "Certaines notes sont invalides."
    assert set(donnees["erreurs"]) == {"notes[0].valeur", "notes[1].valeur", "notes[2].valeur"}
    assert donnees["erreurs"]["notes[0].valeur"] == ["La note doit être comprise entre 0 et 20."]
    assert not Note.objects.exists()


def test_note_unique_saisie_par_le_titulaire(client_de, classe_itt1):
    c = classe_itt1

    reponse = saisir_tout(client_de(c["titulaire"]), c, c["aff_sport_A"], "NOTE", [15, 14, 13])

    assert reponse.status_code == 200


def test_composante_absente_de_l_ec_400(client_de, classe_itt1):
    """Algèbre 1 n'a pas de note unique : type absent de l'EC → 400."""
    c = classe_itt1

    assert client_de(c["titulaire"]).get(url_feuille(c["aff_algebre_A"]) + "?type=NOTE").status_code == 400


# --- Autorisations (T-AZ) ---------------------------------------------------


def test_T_AZ_01_etudiant_appelle_la_saisie(client_de, classe_itt1):
    c = classe_itt1
    api = client_de(c["e1"].utilisateur)

    reponse = saisir_tout(api, c, c["aff_analyse_A"], "SN", [20, 20, 20])

    assert reponse.status_code == 403
    assert set(reponse.json()) == CLES_ERREUR
    assert api.get(url_feuille(c["aff_analyse_A"]) + "?type=SN").status_code == 403
    assert api.post(url_feuille(c["aff_analyse_A"]) + "soumettre/", {"type": "SN"}, format="json").status_code == 403
    assert not Note.objects.exists()


def test_T_AZ_02_etudiant_demande_les_notes_d_un_autre(client_de, classe_itt1):
    c = classe_itt1
    note = Note.objects.create(ligne=ligne(c["e2"], c["IT111"]), type="SN", valeur=12, statut="PUBLIEE")
    api = client_de(c["e1"].utilisateur)

    assert api.get(f"/api/v1/etudiants/{c['e2'].id}/").status_code == 403
    assert api.get(f"/api/v1/notes/{note.id}/historique/").status_code == 403
    assert api.get(url_feuille(c["aff_analyse_A"]) + "?type=SN").status_code == 403


def test_T_AZ_03_tp_saisit_pour_un_groupe_non_affecte(client_de, classe_itt1):
    c = classe_itt1
    api = client_de(c["encadrant_g1"])
    note_g2 = {"ligne": ligne(c["e3"], c["IT111"]).id, "valeur": 15}  # e3 est en G2

    # Par l'affectation d'un collègue (G2) …
    par_autre_affectation = saisir(api, c["aff_analyse_G2"], "TP", [note_g2])
    # … ou en glissant un étudiant de G2 dans sa propre feuille (G1).
    par_sa_feuille = saisir(api, c["aff_analyse_G1"], "TP", [note_g2])

    assert par_autre_affectation.status_code == 403
    assert par_sa_feuille.status_code == 403
    assert not Note.objects.exists()


@pytest.mark.parametrize("type_", ["CC", "SN"])
def test_T_AZ_04_tp_ne_saisit_pas_sn(client_de, classe_itt1, type_):
    """L'encadrant de TP ne saisit ni CC ni SN (RG-NOT-03) : 403 (tests.md l'emporte sur le 400 d'api.md)."""
    c = classe_itt1
    api = client_de(c["encadrant_g1"])

    reponse = saisir(api, c["aff_analyse_G1"], type_, [{"ligne": ligne(c["e1"], c["IT111"]).id, "valeur": 15}])

    assert reponse.status_code == 403
    assert api.get(url_feuille(c["aff_analyse_G1"]) + f"?type={type_}").status_code == 403
    assert not Note.objects.exists()


def test_titulaire_ne_saisit_pas_le_tp(client_de, classe_itt1):
    c = classe_itt1

    reponse = saisir(client_de(c["titulaire"]), c["aff_analyse_A"], "TP", [{"ligne": ligne(c["e1"], c["IT111"]).id, "valeur": 15}])

    assert reponse.status_code == 403


def test_T_AZ_05_enseignant_modifie_une_note_soumise(client_de, classe_itt1):
    c = classe_itt1
    api = client_de(c["titulaire"])
    saisir_tout(api, c, c["aff_analyse_A"], "SN", [10, 11, 12])
    assert api.post(url_feuille(c["aff_analyse_A"]) + "soumettre/", {"type": "SN"}, format="json").status_code == 200

    reponse = saisir(api, c["aff_analyse_A"], "SN", [{"ligne": ligne(c["e1"], c["IT111"]).id, "valeur": 20}])

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "notes_deja_soumises"
    assert Note.objects.get(ligne=ligne(c["e1"], c["IT111"]), type="SN").valeur == Decimal("10")


def test_T_AZ_06_etudiant_lit_des_notes_non_publiees(client_de, classe_itt1, scolarite):
    """Aucune note non publiée n'est visible de l'étudiant (RG-NOT-05)."""
    c = classe_itt1
    api = client_de(c["titulaire"])
    saisir_tout(api, c, c["aff_algebre_A"], "CC", [12, 12, 12])
    saisir_tout(api, c, c["aff_algebre_A"], "SN", [14, 14, 14])
    api.post(url_feuille(c["aff_algebre_A"]) + "soumettre/", {"type": "CC"}, format="json")
    inscription = c["e1"].inscriptions.get()

    # Brouillon et soumise : aucune note dans ce que voit l'étudiant.
    resultats = resultats_semestre(inscription, 1)
    assert all(ec["notes"] == {} and ec["moyenne"] is None for ue in resultats["ues"] for ec in ue["ecs"])
    courante = client_de(c["e1"].utilisateur).get("/api/v1/inscriptions/moi/courante/")
    assert courante.status_code == 200
    assert "valeur" not in courante.content.decode()

    # Après publication du CC, seul le CC apparaît.
    client_de(scolarite).post(
        "/api/v1/notes/publier/", {"ec": c["IT112"].id, "section": c["A"].id, "type": "CC"}, format="json"
    )
    algebre = next(ec for ue in resultats_semestre(inscription, 1)["ues"] for ec in ue["ecs"] if ec["code"] == "IT112")
    assert set(algebre["notes"]) == {"CC"}
    assert algebre["moyenne"] is None


def test_T_AZ_12_saisie_hors_periode(client_de, classe_itt1):
    c = classe_itt1
    api = client_de(c["titulaire"])
    periode = c["saisie"]

    periode.ouverte = False
    periode.save()
    fermee = saisir_tout(api, c, c["aff_analyse_A"], "SN", [10, 11, 12])

    periode.ouverte = True
    periode.fin = timezone.now() - timedelta(minutes=1)
    periode.save()
    depassee = saisir_tout(api, c, c["aff_analyse_A"], "SN", [10, 11, 12])

    assert fermee.status_code == 409
    assert depassee.status_code == 409
    assert fermee.json()["code"] == "periode_fermee"
    assert not Note.objects.exists()
    assert api.get(url_feuille(c["aff_analyse_A"]) + "?type=SN").json()["periode"]["ouverte"] is False


def test_saisie_sans_periode_409(client_de, classe_itt1):
    c = classe_itt1
    c["saisie"].delete()

    assert saisir_tout(client_de(c["titulaire"]), c, c["aff_analyse_A"], "SN", [10, 11, 12]).status_code == 409


def test_T_AZ_13_saisie_et_correction_apres_cloture(client_de, classe_itt1, scolarite):
    c = classe_itt1
    note = Note.objects.create(ligne=ligne(c["e1"], c["IT111"]), type="CC", valeur=10, statut="PUBLIEE")
    c["annee"].statut = "CLOTUREE"
    c["annee"].save()

    saisie = saisir_tout(client_de(c["titulaire"]), c, c["aff_analyse_A"], "SN", [10, 11, 12])
    correction = client_de(scolarite).post(f"/api/v1/notes/{note.id}/corriger/", {"valeur": 12, "motif": "Erreur"}, format="json")

    assert saisie.status_code == 409
    assert correction.status_code == 409
    assert correction.json()["code"] == "annee_cloturee"


# --- Soumission (F11) ------------------------------------------------------


def test_soumettre_avec_notes_manquantes_409(client_de, classe_itt1):
    c = classe_itt1
    api = client_de(c["titulaire"])
    saisir(api, c["aff_analyse_A"], "SN", [{"ligne": ligne(c["e1"], c["IT111"]).id, "valeur": 12}])

    reponse = api.post(url_feuille(c["aff_analyse_A"]) + "soumettre/", {"type": "SN"}, format="json")

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "notes_manquantes"


def test_soumettre_verrouille_les_notes(client_de, classe_itt1):
    c = classe_itt1
    api = client_de(c["titulaire"])
    saisir_tout(api, c, c["aff_analyse_A"], "SN", [10, 11, None])

    reponse = api.post(url_feuille(c["aff_analyse_A"]) + "soumettre/", {"type": "SN"}, format="json")

    assert reponse.status_code == 200
    assert reponse.json()["statut"] == "SOUMISE"
    assert set(Note.objects.values_list("statut", flat=True)) == {"SOUMISE"}
    # Une deuxième soumission est refusée.
    assert api.post(url_feuille(c["aff_analyse_A"]) + "soumettre/", {"type": "SN"}, format="json").status_code == 409


def test_soumettre_hors_periode_409(client_de, classe_itt1):
    c = classe_itt1
    api = client_de(c["titulaire"])
    saisir_tout(api, c, c["aff_analyse_A"], "SN", [10, 11, 12])
    c["saisie"].ouverte = False
    c["saisie"].save()

    assert api.post(url_feuille(c["aff_analyse_A"]) + "soumettre/", {"type": "SN"}, format="json").status_code == 409


# --- Mes affectations (F10) ------------------------------------------------


def test_mes_affectations_et_avancement(client_de, classe_itt1):
    c = classe_itt1
    api = client_de(c["titulaire"])
    saisir_tout(api, c, c["aff_analyse_A"], "CC", [10, 11, 12])
    api.post(url_feuille(c["aff_analyse_A"]) + "soumettre/", {"type": "CC"}, format="json")
    saisir(api, c["aff_analyse_A"], "SN", [{"ligne": ligne(c["e1"], c["IT111"]).id, "valeur": 12}])

    reponse = api.get("/api/v1/affectations/moi/")

    assert reponse.status_code == 200
    donnees = reponse.json()
    assert len(donnees) == 3  # seulement les siennes
    analyse = next(a for a in donnees if a["id"] == c["aff_analyse_A"].id)
    assert analyse["ec"]["code"] == "IT111"
    assert analyse["ue"] == "IT11"
    assert analyse["section"] == "ITT1 · A"
    assert analyse["intervention"] == "CLASSE"
    assert analyse["effectif"] == 3
    assert analyse["composantes"] == {
        "CC": {"statut": "SOUMISE", "saisies": 3},
        "SN": {"statut": "BROUILLON", "saisies": 1},
    }


@pytest.mark.parametrize("role", [Role.ETUDIANT, Role.SCOLARITE, Role.ADMIN])
def test_mes_affectations_reservees_aux_enseignants(client_de, creer_utilisateur, role):
    assert client_de(creer_utilisateur(role)).get("/api/v1/affectations/moi/").status_code == 403


def test_retirer_une_affectation_avec_des_notes_409(client_de, classe_itt1, creer_utilisateur):
    c = classe_itt1
    saisir_tout(client_de(c["titulaire"]), c, c["aff_analyse_A"], "CC", [10, 11, 12])
    admin = creer_utilisateur(Role.ADMIN)

    reponse = client_de(admin).delete(f"/api/v1/affectations/{c['aff_analyse_A'].id}/")

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "notes_saisies"
    assert Affectation.objects.filter(pk=c["aff_analyse_A"].pk).exists()
    # Sans notes, le retrait reste possible.
    assert client_de(admin).delete(f"/api/v1/affectations/{c['aff_analyse_G2'].id}/").status_code == 204


# --- Publication (F11) -----------------------------------------------------


def test_notes_a_publier_puis_publication(client_de, classe_itt1, scolarite):
    c = classe_itt1
    saisir_tout(client_de(c["titulaire"]), c, c["aff_analyse_A"], "SN", [10, 11, 12])
    client_de(c["titulaire"]).post(url_feuille(c["aff_analyse_A"]) + "soumettre/", {"type": "SN"}, format="json")
    api = client_de(scolarite)

    attente = api.get("/api/v1/notes/a-publier/")
    assert attente.status_code == 200
    assert len(attente.json()) == 1
    element = attente.json()[0]
    assert element["ec"]["code"] == "IT111"
    assert element["section"]["libelle"] == "ITT1 · A"
    assert element["type"] == "SN"
    assert element["enseignant"] == "NDONGO Paul"
    assert api.get("/api/v1/notes/a-publier/?niveau=2").json() == []

    reponse = api.post("/api/v1/notes/publier/", {"ec": c["IT111"].id, "section": c["A"].id, "type": "SN"}, format="json")

    assert reponse.status_code == 200
    assert reponse.json()["statut"] == "PUBLIEE"
    assert set(Note.objects.values_list("statut", flat=True)) == {"PUBLIEE"}
    assert api.get("/api/v1/notes/a-publier/").json() == []


def test_publier_une_composante_non_soumise_409(client_de, classe_itt1, scolarite):
    c = classe_itt1
    saisir_tout(client_de(c["titulaire"]), c, c["aff_analyse_A"], "SN", [10, 11, 12])

    reponse = client_de(scolarite).post(
        "/api/v1/notes/publier/", {"ec": c["IT111"].id, "section": c["A"].id, "type": "SN"}, format="json"
    )

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "composante_non_soumise"


def test_publier_le_tp_par_groupe(client_de, classe_itt1, scolarite):
    c = classe_itt1
    api = client_de(c["encadrant_g1"])
    saisir(api, c["aff_analyse_G1"], "TP", [{"ligne": ligne(e, c["IT111"]).id, "valeur": 14} for e in (c["e1"], c["e2"])])
    api.post(url_feuille(c["aff_analyse_G1"]) + "soumettre/", {"type": "TP"}, format="json")

    par_classe = client_de(scolarite).post("/api/v1/notes/publier/", {"ec": c["IT111"].id, "section": c["A"].id, "type": "TP"}, format="json")
    par_groupe = client_de(scolarite).post("/api/v1/notes/publier/", {"ec": c["IT111"].id, "section": c["G1"].id, "type": "TP"}, format="json")

    assert par_classe.status_code == 400
    assert par_groupe.status_code == 200
    assert par_groupe.json()["publiees"] == 2


@pytest.mark.parametrize("role", [Role.ENSEIGNANT, Role.ADMIN, Role.ETUDIANT])
def test_publication_reservee_a_la_scolarite(client_de, creer_utilisateur, classe_itt1, role):
    c = classe_itt1
    api = client_de(creer_utilisateur(role))

    assert api.get("/api/v1/notes/a-publier/").status_code == 403
    assert api.post("/api/v1/notes/publier/", {"ec": c["IT111"].id, "section": c["A"].id, "type": "SN"}, format="json").status_code == 403


# --- Correction (F12) ------------------------------------------------------


def test_corriger_une_note_publiee_avec_trace(client_de, classe_itt1, scolarite):
    c = classe_itt1
    note = Note.objects.create(ligne=ligne(c["e1"], c["IT111"]), type="SN", valeur=Decimal("8"), statut="PUBLIEE")
    api = client_de(scolarite)

    reponse = api.post(f"/api/v1/notes/{note.id}/corriger/", {"valeur": 12.5, "motif": "Erreur de report."}, format="json")

    assert reponse.status_code == 200
    assert reponse.json()["note"]["valeur"] == 12.5
    assert reponse.json()["note"]["statut"] == "PUBLIEE"
    correction = CorrectionNote.objects.get()
    assert (correction.ancienne_valeur, correction.nouvelle_valeur, correction.motif, correction.auteur) == (
        Decimal("8"),
        Decimal("12.5"),
        "Erreur de report.",
        scolarite,
    )
    historique = api.get(f"/api/v1/notes/{note.id}/historique/").json()
    assert historique[0]["ancienne_valeur"] == 8
    assert historique[0]["nouvelle_valeur"] == 12.5
    assert historique[0]["auteur"] == "BIYONG Ruth"


def test_corriger_en_absence(client_de, classe_itt1, scolarite):
    c = classe_itt1
    note = Note.objects.create(ligne=ligne(c["e1"], c["IT111"]), type="SN", valeur=Decimal("8"), statut="PUBLIEE")

    client_de(scolarite).post(f"/api/v1/notes/{note.id}/corriger/", {"absent": True, "motif": "Absente."}, format="json")

    note.refresh_from_db()
    assert (note.valeur, note.absent) == (None, True)
    assert CorrectionNote.objects.get().nouvel_absent is True


def test_corriger_sans_motif_400(client_de, classe_itt1, scolarite):
    c = classe_itt1
    note = Note.objects.create(ligne=ligne(c["e1"], c["IT111"]), type="SN", valeur=8, statut="PUBLIEE")

    reponse = client_de(scolarite).post(f"/api/v1/notes/{note.id}/corriger/", {"valeur": 12}, format="json")

    assert reponse.status_code == 400
    assert list(reponse.json()["erreurs"]) == ["motif"]


@pytest.mark.parametrize("statut", ["BROUILLON", "SOUMISE"])
def test_pas_de_correction_avant_publication(client_de, classe_itt1, scolarite, statut):
    """RG-NOT-06 : correction après publication seulement ; pas de renvoi d'une note soumise."""
    c = classe_itt1
    note = Note.objects.create(ligne=ligne(c["e1"], c["IT111"]), type="SN", valeur=8, statut=statut)

    reponse = client_de(scolarite).post(f"/api/v1/notes/{note.id}/corriger/", {"valeur": 12, "motif": "x"}, format="json")

    assert reponse.status_code == 409


@pytest.mark.parametrize("role", [Role.ENSEIGNANT, Role.ADMIN, Role.ETUDIANT])
def test_correction_reservee_a_la_scolarite(client_de, creer_utilisateur, classe_itt1, role):
    c = classe_itt1
    note = Note.objects.create(ligne=ligne(c["e1"], c["IT111"]), type="SN", valeur=8, statut="PUBLIEE")

    reponse = client_de(creer_utilisateur(role)).post(f"/api/v1/notes/{note.id}/corriger/", {"valeur": 12, "motif": "x"}, format="json")

    assert reponse.status_code == 403
