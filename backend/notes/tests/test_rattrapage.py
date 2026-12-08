"""F21 : session de rattrapage (RG-NOT-07, RG-VAL-06) ; T-AZ-11."""
from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone

from comptes.models import Role
from notes.models import Note
from resultats.services import resultats_semestre
from scolarite.models import LigneInscription
from structure.models import Periode

pytestmark = pytest.mark.django_db


def ligne(etudiant, ec):
    return LigneInscription.objects.get(inscription__etudiant=etudiant, ec=ec)


def publier_notes(etudiant, ec, **valeurs):
    for type_, valeur in valeurs.items():
        Note.objects.create(ligne=ligne(etudiant, ec), type=type_, valeur=Decimal(valeur), statut="PUBLIEE")


@pytest.fixture
def session(classe_itt1):
    """T-CAL-04 pour e1 (Algèbre 1 = 6,50, IT11 non validée) ; e2 valide IT11 ; e3 sans notes."""
    c = classe_itt1
    publier_notes(c["e1"], c["IT111"], CC="12", TP="15", SN="13")  # 13,20
    publier_notes(c["e1"], c["IT112"], CC="8", SN="5.5")  # 6,50
    publier_notes(c["e2"], c["IT111"], CC="12", TP="15", SN="13")
    publier_notes(c["e2"], c["IT112"], CC="12", SN="12")
    maintenant = timezone.now()
    c["rattrapage"] = Periode.objects.create(
        annee=c["annee"], type="RATTRAPAGE", semestre=1, debut=maintenant - timedelta(days=1), fin=maintenant + timedelta(days=3), ouverte=True
    )
    return c


def url(affectation, suite=""):
    return f"/api/v1/affectations/{affectation.id}/notes/{suite}"


def test_feuille_de_rattrapage_limitee_aux_eligibles(client_de, session):
    c = session

    algebre = client_de(c["titulaire"]).get(url(c["aff_algebre_A"]) + "?type=RATTRAPAGE")
    analyse = client_de(c["titulaire"]).get(url(c["aff_analyse_A"]) + "?type=RATTRAPAGE")

    assert algebre.status_code == 200
    assert [l["matricule"] for l in algebre.json()["lignes"]] == ["25T014"]
    assert algebre.json()["periode"]["ouverte"] is True
    # Analyse 1 (13,20) n'est pas sous sa note minimale : personne au rattrapage (RG-VAL-06).
    assert analyse.json()["lignes"] == []


def test_T_AZ_11_rattrapage_pour_un_ec_non_eligible(client_de, session):
    c = session
    api = client_de(c["titulaire"])

    # e2 a validé IT11 ; e1 n'est pas sous la note minimale en Analyse 1.
    ue_validee = api.put(url(c["aff_algebre_A"]), {"type": "RATTRAPAGE", "notes": [{"ligne": ligne(c["e2"], c["IT112"]).id, "valeur": 15}]}, format="json")
    ec_au_dessus = api.put(url(c["aff_analyse_A"]), {"type": "RATTRAPAGE", "notes": [{"ligne": ligne(c["e1"], c["IT111"]).id, "valeur": 15}]}, format="json")

    assert ue_validee.status_code == 400
    assert ue_validee.json()["code"] == "ec_non_eligible"
    assert ec_au_dessus.status_code == 400
    assert not Note.objects.filter(type="RATTRAPAGE").exists()


def test_rattrapage_hors_periode_409(client_de, session):
    c = session
    c["rattrapage"].ouverte = False
    c["rattrapage"].save()

    reponse = client_de(c["titulaire"]).put(
        url(c["aff_algebre_A"]), {"type": "RATTRAPAGE", "notes": [{"ligne": ligne(c["e1"], c["IT112"]).id, "valeur": 11}]}, format="json"
    )

    assert reponse.status_code == 409


def test_seul_l_enseignant_de_la_classe_saisit_le_rattrapage(client_de, session):
    c = session

    reponse = client_de(c["encadrant_g1"]).get(url(c["aff_analyse_G1"]) + "?type=RATTRAPAGE")

    assert reponse.status_code == 403


def test_pas_de_rattrapage_pour_une_note_unique(client_de, session):
    """Le rattrapage remplace la SN (RG-NOT-07) : un EC à note unique n'en a pas."""
    c = session

    assert client_de(c["titulaire"]).get(url(c["aff_sport_A"]) + "?type=RATTRAPAGE").status_code == 400


def test_cycle_du_rattrapage_jusqu_a_la_validation_de_l_ue(client_de, creer_utilisateur, session):
    """T-CAL-06 de bout en bout : rattrapage 11 → Algèbre 1 = 9,80, IT11 = 11,50, validée."""
    c = session
    api = client_de(c["titulaire"])
    ligne_e1 = ligne(c["e1"], c["IT112"])

    assert api.put(url(c["aff_algebre_A"]), {"type": "RATTRAPAGE", "notes": [{"ligne": ligne_e1.id, "valeur": 11}]}, format="json").status_code == 200
    mes = api.get("/api/v1/affectations/moi/").json()
    algebre = next(a for a in mes if a["id"] == c["aff_algebre_A"].id)
    assert algebre["composantes"]["RATTRAPAGE"] == {"statut": "BROUILLON", "saisies": 1, "effectif": 1}
    assert api.post(url(c["aff_algebre_A"], "soumettre/"), {"type": "RATTRAPAGE"}, format="json").status_code == 200

    # Non publiée : rien ne change pour l'étudiant (RG-NOT-05).
    inscription = c["e1"].inscriptions.get()
    avant = resultats_semestre(inscription, 1)
    assert avant["ues"][0]["moyenne"] == 9.85

    scolarite = creer_utilisateur(Role.SCOLARITE)
    publication = client_de(scolarite).post(
        "/api/v1/notes/publier/", {"ec": c["IT112"].id, "section": c["A"].id, "type": "RATTRAPAGE"}, format="json"
    )
    assert publication.status_code == 200

    apres = resultats_semestre(inscription, 1)
    it11 = apres["ues"][0]
    assert next(ec for ec in it11["ecs"] if ec["code"] == "IT112")["moyenne"] == 9.8
    assert (it11["moyenne"], it11["validee"], it11["credits_acquis"]) == (11.5, True, 5)
    # La feuille de rattrapage reste la même après publication (éligibilité jugée hors rattrapage).
    feuille = client_de(c["titulaire"]).get(url(c["aff_algebre_A"]) + "?type=RATTRAPAGE")
    assert feuille.status_code == 200, feuille.json()
    assert [l["matricule"] for l in feuille.json()["lignes"]] == ["25T014"]
