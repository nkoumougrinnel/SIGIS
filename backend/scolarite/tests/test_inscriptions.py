"""F09 inscription proposée et confirmation, F04 placement et validation (RG-INS-01 à 04)."""
from datetime import timedelta

import pytest
from django.utils import timezone

from comptes.models import Role
from scolarite.models import Inscription, Section
from structure.models import EC, UE, Composante, Periode, Specialite

pytestmark = pytest.mark.django_db


@pytest.fixture
def scolarite(creer_utilisateur):
    return creer_utilisateur(Role.SCOLARITE)


@pytest.fixture
def periode_inscription(annee_active):
    maintenant = timezone.now()
    return Periode.objects.create(
        annee=annee_active, type="INSCRIPTION", debut=maintenant - timedelta(days=1), fin=maintenant + timedelta(days=5), ouverte=True
    )


@pytest.fixture
def etudiant(creer_etudiant, annee_active, programme_s1):
    return creer_etudiant(annee_active, "26T001", statut="PROPOSEE", nom="ABENA MEKONGO", prenoms="Christelle")


def test_mon_inscription_courante(client_de, etudiant):
    reponse = client_de(etudiant.utilisateur).get("/api/v1/inscriptions/moi/courante/")

    assert reponse.status_code == 200
    donnees = reponse.json()
    assert {k: donnees[k] for k in ("statut", "annee", "niveau", "specialite", "classe", "groupe_tp")} == {
        "statut": "PROPOSEE",
        "annee": "2026-2027",
        "niveau": 1,
        "specialite": "TC",
        "classe": None,
        "groupe_tp": None,
    }
    assert [ue["code"] for ue in donnees["ues"]] == ["IT11", "IT15"]
    assert [ec["code"] for ec in donnees["ues"][0]["ecs"]] == ["IT111", "IT112"]
    assert donnees["ues"][0]["ecs"][0]["en_dette"] is False


@pytest.mark.parametrize("role", [Role.CANDIDAT, Role.ENSEIGNANT, Role.SCOLARITE])
def test_mon_inscription_reservee_a_l_etudiant(client_de, creer_utilisateur, role):
    assert client_de(creer_utilisateur(role)).get("/api/v1/inscriptions/moi/courante/").status_code == 403


def test_confirmer_mon_inscription(client_de, etudiant, periode_inscription):
    versions = etudiant.inscriptions.get().history.count()

    reponse = client_de(etudiant.utilisateur).post("/api/v1/inscriptions/moi/courante/confirmer/")

    assert reponse.status_code == 200
    assert reponse.json()["statut"] == "CONFIRMEE"
    # RG-INS-04 : historisée.
    assert etudiant.inscriptions.get().history.count() == versions + 1


def test_confirmer_periode_fermee_409(client_de, etudiant, periode_inscription):
    periode_inscription.ouverte = False
    periode_inscription.save()

    reponse = client_de(etudiant.utilisateur).post("/api/v1/inscriptions/moi/courante/confirmer/")

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "periode_fermee"


def test_confirmer_deux_fois_409(client_de, etudiant, periode_inscription):
    api = client_de(etudiant.utilisateur)
    api.post("/api/v1/inscriptions/moi/courante/confirmer/")

    assert api.post("/api/v1/inscriptions/moi/courante/confirmer/").status_code == 409


def test_liste_des_inscriptions(client_de, scolarite, etudiant, creer_etudiant, annee_active):
    creer_etudiant(annee_active, "26T002", statut="CONFIRMEE")
    api = client_de(scolarite)

    assert api.get("/api/v1/inscriptions/").json()["count"] == 2
    resultats = api.get("/api/v1/inscriptions/?statut=CONFIRMEE&niveau=1").json()["results"]
    assert [i["matricule"] for i in resultats] == ["26T002"]


def test_placer_un_etudiant(client_de, scolarite, etudiant, annee_active):
    tc = Specialite.objects.get(code="TC")
    classe = Section.objects.create(annee=annee_active, niveau=1, specialite=tc, type="CLASSE", nom="A")
    groupe = Section.objects.create(annee=annee_active, niveau=1, specialite=tc, type="GROUPE_TP", nom="G2")
    inscription = etudiant.inscriptions.get()
    versions = inscription.history.count()

    reponse = client_de(scolarite).patch(
        f"/api/v1/inscriptions/{inscription.id}/", {"classe": classe.id, "groupe_tp": groupe.id}, format="json"
    )

    assert reponse.status_code == 200
    assert (reponse.json()["classe"], reponse.json()["groupe_tp"]) == ("A", "G2")
    assert inscription.history.count() == versions + 1


def test_placement_incoherent_400(client_de, scolarite, etudiant, annee_active):
    tc = Specialite.objects.get(code="TC")
    groupe = Section.objects.create(annee=annee_active, niveau=1, specialite=tc, type="GROUPE_TP", nom="G1")
    itt2 = Section.objects.create(annee=annee_active, niveau=2, specialite=tc, type="CLASSE", nom="A")
    inscription = etudiant.inscriptions.get()
    api = client_de(scolarite)

    assert api.patch(f"/api/v1/inscriptions/{inscription.id}/", {"classe": groupe.id}, format="json").status_code == 400
    assert api.patch(f"/api/v1/inscriptions/{inscription.id}/", {"classe": itt2.id}, format="json").status_code == 400
    assert api.patch(f"/api/v1/inscriptions/{inscription.id}/", {"specialite": "IR"}, format="json").status_code == 400


def test_changer_la_specialite_suit_le_programme(client_de, scolarite, creer_etudiant, annee_active):
    """RG-INS-02 / RG-INS-03 : en ITT2, la spécialité attribuée au placement fixe les EC du S4."""
    tc, ir = Specialite.objects.get(code="TC"), Specialite.objects.get(code="IR")
    for code, specialite, semestre in [("IT31", tc, 3), ("IT41", ir, 4)]:
        ue = UE.objects.create(code=code, specialite=specialite, semestre=semestre, categorie="FONDAMENTALE", credits=5, valide_a=10)
        Composante.objects.create(ec=EC.objects.create(ue=ue, code=f"{code}1", intitule=code, note_minimale=10), type="NOTE", poids=100)
    etudiant = creer_etudiant(annee_active, "25T099")
    inscription = etudiant.inscriptions.get()
    inscription.niveau = 2
    inscription.save()
    inscription.synchroniser_lignes()
    assert list(inscription.lignes.values_list("ec__code", flat=True)) == ["IT311"]

    reponse = client_de(scolarite).patch(f"/api/v1/inscriptions/{inscription.id}/", {"specialite": "IR"}, format="json")

    assert reponse.status_code == 200
    assert sorted(inscription.lignes.values_list("ec__code", flat=True)) == ["IT311", "IT411"]


def test_valider_une_inscription(client_de, scolarite, etudiant, periode_inscription):
    inscription = etudiant.inscriptions.get()
    api = client_de(scolarite)

    non_confirmee = api.post(f"/api/v1/inscriptions/{inscription.id}/valider/")
    inscription.confirmer()
    validee = api.post(f"/api/v1/inscriptions/{inscription.id}/valider/")

    assert non_confirmee.status_code == 409
    assert non_confirmee.json()["code"] == "inscription_non_confirmee"
    assert validee.status_code == 200
    assert validee.json()["statut"] == "VALIDEE"


def test_le_statut_ne_se_modifie_pas_par_patch(client_de, scolarite, etudiant):
    inscription = etudiant.inscriptions.get()

    client_de(scolarite).patch(f"/api/v1/inscriptions/{inscription.id}/", {"statut": "VALIDEE"}, format="json")

    inscription.refresh_from_db()
    assert inscription.statut == Inscription.Statut.PROPOSEE


@pytest.mark.parametrize("role", [Role.ADMIN, Role.ENSEIGNANT, Role.ETUDIANT])
def test_gestion_des_inscriptions_reservee_a_la_scolarite(client_de, creer_utilisateur, etudiant, role):
    inscription = etudiant.inscriptions.get()
    api = client_de(creer_utilisateur(role))

    assert api.get("/api/v1/inscriptions/").status_code == 403
    assert api.patch(f"/api/v1/inscriptions/{inscription.id}/", {}, format="json").status_code == 403
    assert api.post(f"/api/v1/inscriptions/{inscription.id}/valider/").status_code == 403
