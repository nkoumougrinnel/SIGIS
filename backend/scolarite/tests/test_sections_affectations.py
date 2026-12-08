"""F04 sections et F05 affectations des enseignants."""
import pytest

from comptes.models import Role
from scolarite.models import Affectation, Section
from structure.models import AnneeAcademique, Specialite

pytestmark = pytest.mark.django_db


@pytest.fixture
def admin(creer_utilisateur):
    return creer_utilisateur(Role.ADMIN)


@pytest.fixture
def scolarite(creer_utilisateur):
    return creer_utilisateur(Role.SCOLARITE)


@pytest.fixture
def enseignant(creer_utilisateur):
    return creer_utilisateur(Role.ENSEIGNANT, nom="NDONGO", prenoms="Paul")


@pytest.fixture
def sections(annee_active):
    tc = Specialite.objects.get(code="TC")
    creer = lambda nom, type_: Section.objects.create(annee=annee_active, niveau=1, specialite=tc, type=type_, nom=nom)  # noqa: E731
    return {
        "A": creer("A", Section.Type.CLASSE),
        "B": creer("B", Section.Type.CLASSE),
        "G1": creer("G1", Section.Type.GROUPE_TP),
    }


# --- Sections (F04) --------------------------------------------------------


def test_scolarite_cree_une_section(client_de, scolarite, annee_active):
    corps = {"annee": annee_active.id, "niveau": 1, "specialite": "TC", "type": "GROUPE_TP", "nom": "G1"}

    reponse = client_de(scolarite).post("/api/v1/sections/", corps, format="json")

    assert reponse.status_code == 201
    assert reponse.json()["libelle"] == "ITT1 · G1"


def test_section_en_double_400(client_de, scolarite, sections, annee_active):
    corps = {"annee": annee_active.id, "niveau": 1, "specialite": "TC", "type": "CLASSE", "nom": "A"}

    assert client_de(scolarite).post("/api/v1/sections/", corps, format="json").status_code == 400


def test_section_niveau_hors_1_a_3_400(client_de, scolarite, annee_active):
    corps = {"annee": annee_active.id, "niveau": 4, "specialite": "TC", "type": "CLASSE", "nom": "A"}

    assert client_de(scolarite).post("/api/v1/sections/", corps, format="json").status_code == 400


def test_l_admin_liste_mais_ne_cree_pas_de_section(client_de, admin, sections, annee_active):
    client = client_de(admin)
    corps = {"annee": annee_active.id, "niveau": 1, "specialite": "TC", "type": "CLASSE", "nom": "C"}

    assert client.get("/api/v1/sections/").json()["count"] == 3
    assert client.post("/api/v1/sections/", corps, format="json").status_code == 403


@pytest.mark.parametrize("role", [Role.ENSEIGNANT, Role.ETUDIANT, Role.CANDIDAT])
def test_sections_refusees_aux_autres_roles(client_de, creer_utilisateur, sections, role):
    assert client_de(creer_utilisateur(role)).get("/api/v1/sections/").status_code == 403


def test_sections_filtrees(client_de, scolarite, sections, annee_active):
    client = client_de(scolarite)

    assert client.get("/api/v1/sections/?niveau=1&type=CLASSE").json()["count"] == 2
    assert client.get(f"/api/v1/sections/?annee={annee_active.id}&type=GROUPE_TP").json()["count"] == 1
    assert client.get("/api/v1/sections/?niveau=2").json()["count"] == 0


# --- Affectations (F05) ----------------------------------------------------


def test_admin_affecte_un_titulaire(client_de, admin, enseignant, programme_s1, sections):
    corps = {"enseignant": enseignant.id, "ec": programme_s1["IT111"].id, "section": sections["A"].id, "intervention": "CLASSE"}

    reponse = client_de(admin).post("/api/v1/affectations/", corps, format="json")

    assert reponse.status_code == 201
    donnees = reponse.json()
    assert donnees["enseignant"] == {"id": enseignant.id, "nom_complet": "NDONGO Paul"}
    assert donnees["ec"]["code"] == "IT111"
    assert donnees["ue"] == "IT11"
    assert donnees["section"]["libelle"] == "ITT1 · A"
    assert donnees["intervention"] == "CLASSE"


def test_admin_affecte_un_encadrant_de_tp(client_de, admin, enseignant, programme_s1, sections):
    corps = {"enseignant": enseignant.id, "ec": programme_s1["IT111"].id, "section": sections["G1"].id, "intervention": "TP"}

    assert client_de(admin).post("/api/v1/affectations/", corps, format="json").status_code == 201


def test_deuxieme_titulaire_pour_le_meme_ec_et_la_meme_section_409(
    client_de, admin, enseignant, creer_utilisateur, programme_s1, sections
):
    Affectation.objects.create(enseignant=enseignant, ec=programme_s1["IT111"], section=sections["A"], intervention="CLASSE")
    autre = creer_utilisateur(Role.ENSEIGNANT)
    corps = {"enseignant": autre.id, "ec": programme_s1["IT111"].id, "section": sections["A"].id, "intervention": "CLASSE"}

    reponse = client_de(admin).post("/api/v1/affectations/", corps, format="json")

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "titulaire_existant"


@pytest.mark.parametrize(
    "ec, section, intervention, champ",
    [
        ("IT111", "G1", "CLASSE", "section"),  # intervention Classe sur un groupe de TP
        ("IT111", "A", "TP", "section"),  # intervention TP sur une classe
        ("IT112", "G1", "TP", "intervention"),  # Algèbre 1 n'a pas de TP (RG-NOT-02)
    ],
)
def test_affectation_incoherente_400(client_de, admin, enseignant, programme_s1, sections, ec, section, intervention, champ):
    corps = {"enseignant": enseignant.id, "ec": programme_s1[ec].id, "section": sections[section].id, "intervention": intervention}

    reponse = client_de(admin).post("/api/v1/affectations/", corps, format="json")

    assert reponse.status_code == 400
    assert champ in reponse.json()["erreurs"]


def test_affectation_section_d_un_autre_niveau_400(client_de, admin, enseignant, programme_s1, annee_active):
    tc = Specialite.objects.get(code="TC")
    itt2 = Section.objects.create(annee=annee_active, niveau=2, specialite=tc, type="CLASSE", nom="A")
    corps = {"enseignant": enseignant.id, "ec": programme_s1["IT111"].id, "section": itt2.id, "intervention": "CLASSE"}

    assert client_de(admin).post("/api/v1/affectations/", corps, format="json").status_code == 400


def test_affecter_un_compte_non_enseignant_400(client_de, admin, scolarite, programme_s1, sections):
    corps = {"enseignant": scolarite.id, "ec": programme_s1["IT111"].id, "section": sections["A"].id, "intervention": "CLASSE"}

    reponse = client_de(admin).post("/api/v1/affectations/", corps, format="json")

    assert reponse.status_code == 400
    assert list(reponse.json()["erreurs"]) == ["enseignant"]


def test_liste_des_affectations_filtree(client_de, admin, enseignant, creer_utilisateur, programme_s1, sections):
    autre = creer_utilisateur(Role.ENSEIGNANT)
    Affectation.objects.create(enseignant=enseignant, ec=programme_s1["IT111"], section=sections["A"], intervention="CLASSE")
    Affectation.objects.create(enseignant=autre, ec=programme_s1["IT112"], section=sections["B"], intervention="CLASSE")
    client = client_de(admin)

    assert client.get("/api/v1/affectations/?niveau=1").json()["count"] == 2
    assert client.get("/api/v1/affectations/?niveau=2").json()["count"] == 0
    assert client.get(f"/api/v1/affectations/?enseignant={autre.id}").json()["results"][0]["ec"]["code"] == "IT112"
    assert client.get(f"/api/v1/affectations/?ec={programme_s1['IT111'].id}").json()["count"] == 1


def test_admin_retire_une_affectation(client_de, admin, enseignant, programme_s1, sections):
    affectation = Affectation.objects.create(
        enseignant=enseignant, ec=programme_s1["IT111"], section=sections["A"], intervention="CLASSE"
    )

    assert client_de(admin).delete(f"/api/v1/affectations/{affectation.id}/").status_code == 204
    assert not Affectation.objects.exists()


@pytest.mark.parametrize("role", [Role.SCOLARITE, Role.ENSEIGNANT, Role.ETUDIANT, Role.CANDIDAT])
def test_seul_l_admin_gere_les_affectations(client_de, creer_utilisateur, enseignant, programme_s1, sections, role):
    affectation = Affectation.objects.create(
        enseignant=enseignant, ec=programme_s1["IT111"], section=sections["A"], intervention="CLASSE"
    )
    client = client_de(creer_utilisateur(role))
    corps = {"enseignant": enseignant.id, "ec": programme_s1["IT112"].id, "section": sections["A"].id, "intervention": "CLASSE"}

    assert client.get("/api/v1/affectations/").status_code == 403
    assert client.post("/api/v1/affectations/", corps, format="json").status_code == 403
    assert client.delete(f"/api/v1/affectations/{affectation.id}/").status_code == 403
    assert AnneeAcademique.objects.count() == 1
