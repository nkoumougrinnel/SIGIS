"""F13, F14, F23 : résultats publiés, relevé et attestation PDF ; T-AZ-02, T-AZ-06."""
import pytest

from comptes.models import Role
from notes.models import Note
from scolarite.models import LigneInscription

pytestmark = pytest.mark.django_db

MES_RESULTATS = "/api/v1/etudiants/moi/resultats/"
RELEVE = "/api/v1/etudiants/moi/releve/"
ATTESTATION = "/api/v1/etudiants/moi/attestation/"


def noter(etudiant, ec, type_, valeur, statut="PUBLIEE"):
    ligne = LigneInscription.objects.get(inscription__etudiant=etudiant, ec=ec)
    return Note.objects.create(ligne=ligne, type=type_, valeur=valeur, statut=statut)


@pytest.fixture
def notes_publiees(classe_itt1):
    """IT111 complet et publié pour e1 et e2 ; IT112 de e1 soumis seulement."""
    c = classe_itt1
    for etudiant, cc, tp, sn in ((c["e1"], 12, 15, 13), (c["e2"], 8, 9, 6)):
        noter(etudiant, c["IT111"], "CC", cc)
        noter(etudiant, c["IT111"], "TP", tp)
        noter(etudiant, c["IT111"], "SN", sn)
    noter(c["e1"], c["IT112"], "CC", 18, statut="SOUMISE")
    noter(c["e1"], c["IT112"], "SN", 18, statut="SOUMISE")
    return c


def test_mes_resultats_seulement_publies(client_de, notes_publiees):
    c = notes_publiees
    donnees = client_de(c["e1"].utilisateur).get(MES_RESULTATS).json()

    assert donnees["semestre"] == 1
    assert [ue["code"] for ue in donnees["ues"]] == ["IT11"]
    ecs = {ec["code"]: ec for ec in donnees["ues"][0]["ecs"]}
    assert ecs["IT111"]["moyenne"] == 13.2  # 12×0,2 + 15×0,2 + 13×0,6
    assert ecs["IT112"]["notes"] == {} and ecs["IT112"]["moyenne"] is None
    assert set(donnees) >= {"semestre", "moyenne", "credits", "ues", "rattrapage", "decision"}


def test_T_AZ_06_resultats_sans_note_publiee(client_de, classe_itt1):
    c = classe_itt1
    noter(c["e1"], c["IT111"], "SN", 15, statut="SOUMISE")

    reponse = client_de(c["e1"].utilisateur).get(MES_RESULTATS + "?semestre=1")

    assert reponse.status_code == 200
    donnees = reponse.json()
    assert donnees["ues"] == [] and donnees["moyenne"] is None and donnees["rattrapage"] is None
    assert donnees["credits"]["acquis"] == 0
    assert "15" not in str(donnees["ues"])


def test_semestre_par_defaut_premier_du_niveau(client_de, classe_itt1):
    donnees = client_de(classe_itt1["e1"].utilisateur).get(MES_RESULTATS).json()
    assert donnees["semestre"] == 1 and donnees["semestres"] == [1, 2]


def test_semestre_invalide(client_de, classe_itt1):
    reponse = client_de(classe_itt1["e1"].utilisateur).get(MES_RESULTATS + "?semestre=9")
    assert reponse.status_code == 400
    assert set(reponse.json()) == {"code", "detail", "erreurs"}


def test_T_AZ_02_etudiant_demande_les_resultats_ou_le_releve_d_un_autre(client_de, notes_publiees):
    c = notes_publiees
    api = client_de(c["e1"].utilisateur)

    assert api.get(f"/api/v1/etudiants/{c['e2'].id}/resultats/").status_code == 403
    # Les routes « moi » ignorent tout identifiant : e1 ne reçoit que ses propres notes.
    donnees = api.get(MES_RESULTATS + f"?etudiant={c['e2'].id}").json()
    assert donnees["ues"][0]["ecs"][0]["moyenne"] == 13.2
    releve = api.get(RELEVE + f"?semestre=1&etudiant={c['e2'].id}")
    assert releve.status_code == 200 and b"25K027" not in releve.content


def test_scolarite_lit_les_resultats_d_un_etudiant(client_de, creer_utilisateur, notes_publiees):
    c = notes_publiees
    api = client_de(creer_utilisateur(Role.SCOLARITE))

    donnees = api.get(f"/api/v1/etudiants/{c['e2'].id}/resultats/?semestre=1").json()

    assert donnees["ues"][0]["ecs"][0]["moyenne"] == 7.0  # 8×0,2 + 9×0,2 + 6×0,6
    assert api.get("/api/v1/etudiants/99999/resultats/").status_code == 404


def test_enseignant_ne_lit_pas_les_resultats(client_de, classe_itt1):
    c = classe_itt1
    assert client_de(c["titulaire"]).get(f"/api/v1/etudiants/{c['e1'].id}/resultats/").status_code == 403
    assert client_de(c["titulaire"]).get(MES_RESULTATS).status_code == 403


def test_releve_pdf(client_de, notes_publiees):
    reponse = client_de(notes_publiees["e1"].utilisateur).get(RELEVE + "?semestre=1")

    assert reponse.status_code == 200
    assert reponse["Content-Type"] == "application/pdf"
    assert reponse.content.startswith(b"%PDF")


def test_releve_sans_note_publiee_404(client_de, classe_itt1):
    reponse = client_de(classe_itt1["e1"].utilisateur).get(RELEVE + "?semestre=2")

    assert reponse.status_code == 404
    assert set(reponse.json()) == {"code", "detail", "erreurs"}


def test_attestation_pdf(client_de, classe_itt1):
    reponse = client_de(classe_itt1["e1"].utilisateur).get(ATTESTATION)

    assert reponse.status_code == 200
    assert reponse["Content-Type"] == "application/pdf"
    assert reponse.content.startswith(b"%PDF")


def test_attestation_inscription_non_validee_409(client_de, annee_active, creer_etudiant):
    etudiant = creer_etudiant(annee_active, "26T001", statut="CONFIRMEE")

    reponse = client_de(etudiant.utilisateur).get(ATTESTATION)

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "inscription_non_validee"


def test_documents_reserves_a_l_etudiant(client_de, creer_utilisateur):
    api = client_de(creer_utilisateur(Role.SCOLARITE))
    assert api.get(RELEVE).status_code == 403
    assert api.get(ATTESTATION).status_code == 403
