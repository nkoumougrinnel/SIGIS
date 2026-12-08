"""F03, F17, F18 : années, spécialités, programme (UE, EC, composantes), paramètres, périodes."""
from decimal import Decimal

import pytest

from comptes.models import Role
from structure.models import EC, UE, AnneeAcademique, Parametre, Periode

pytestmark = pytest.mark.django_db

CLES_ERREUR = {"code", "detail", "erreurs"}
TOUS_LES_ROLES = [Role.CANDIDAT, Role.ETUDIANT, Role.ENSEIGNANT, Role.SCOLARITE, Role.ADMIN]
NON_ADMIN = [Role.CANDIDAT, Role.ETUDIANT, Role.ENSEIGNANT, Role.SCOLARITE]


@pytest.fixture
def admin(creer_utilisateur):
    return creer_utilisateur(Role.ADMIN)


@pytest.fixture
def scolarite(creer_utilisateur):
    return creer_utilisateur(Role.SCOLARITE)


# --- Authentification ------------------------------------------------------


@pytest.mark.parametrize(
    "url", ["/api/v1/annees/", "/api/v1/specialites/", "/api/v1/ues/", "/api/v1/periodes/", "/api/v1/parametres/"]
)
def test_sans_jeton_401(client, url):
    reponse = client.get(url)

    assert reponse.status_code == 401
    assert set(reponse.json()) == CLES_ERREUR


# --- Années (F17) ----------------------------------------------------------


@pytest.mark.parametrize("role", TOUS_LES_ROLES)
def test_tous_les_roles_listent_les_annees(client_de, creer_utilisateur, annee_active, role):
    reponse = client_de(creer_utilisateur(role)).get("/api/v1/annees/")

    assert reponse.status_code == 200
    assert reponse.json()["results"][0]["libelle"] == "2026-2027"
    assert reponse.json()["results"][0]["statut"] == "ACTIVE"


def test_admin_cree_une_annee_en_preparation(client_de, admin):
    reponse = client_de(admin).post(
        "/api/v1/annees/",
        {"libelle": "2027-2028", "date_debut": "2027-09-13", "date_fin": "2028-07-14", "statut": "ACTIVE"},
    )

    assert reponse.status_code == 201
    assert reponse.json()["statut"] == "PREPARATION"  # le statut envoyé est ignoré


def test_creer_une_annee_dates_inversees_400(client_de, admin):
    reponse = client_de(admin).post(
        "/api/v1/annees/", {"libelle": "2027-2028", "date_debut": "2028-07-14", "date_fin": "2027-09-13"}
    )

    assert reponse.status_code == 400
    assert list(reponse.json()["erreurs"]) == ["date_fin"]


def test_creer_une_annee_libelle_existant_400(client_de, admin, annee_active):
    reponse = client_de(admin).post(
        "/api/v1/annees/", {"libelle": "2026-2027", "date_debut": "2026-09-14", "date_fin": "2027-07-16"}
    )

    assert reponse.status_code == 400


@pytest.mark.parametrize("role", NON_ADMIN)
def test_seul_l_admin_cree_ou_active_une_annee(client_de, creer_utilisateur, role):
    client = client_de(creer_utilisateur(role))
    annee = AnneeAcademique.objects.create(libelle="2027-2028", date_debut="2027-09-13", date_fin="2028-07-14")

    assert client.post("/api/v1/annees/", {"libelle": "2028-2029", "date_debut": "2028-09-11", "date_fin": "2029-07-13"}).status_code == 403
    assert client.post(f"/api/v1/annees/{annee.id}/activer/").status_code == 403


def test_activer_une_annee(client_de, admin):
    annee = AnneeAcademique.objects.create(libelle="2026-2027", date_debut="2026-09-14", date_fin="2027-07-16")

    reponse = client_de(admin).post(f"/api/v1/annees/{annee.id}/activer/")

    assert reponse.status_code == 200
    assert reponse.json()["statut"] == "ACTIVE"


def test_activer_alors_qu_une_autre_est_active_409(client_de, admin, annee_active):
    annee = AnneeAcademique.objects.create(libelle="2027-2028", date_debut="2027-09-13", date_fin="2028-07-14")

    reponse = client_de(admin).post(f"/api/v1/annees/{annee.id}/activer/")

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "autre_annee_active"
    annee.refresh_from_db()
    assert annee.statut == AnneeAcademique.Statut.PREPARATION


def test_activer_une_annee_cloturee_409(client_de, admin):
    annee = AnneeAcademique.objects.create(
        libelle="2025-2026", date_debut="2025-09-15", date_fin="2026-07-17", statut=AnneeAcademique.Statut.CLOTUREE
    )

    reponse = client_de(admin).post(f"/api/v1/annees/{annee.id}/activer/")

    assert reponse.status_code == 409


def test_le_statut_d_une_annee_ne_se_modifie_pas_librement(client_de, admin, annee_active):
    reponse = client_de(admin).patch(f"/api/v1/annees/{annee_active.id}/", {"statut": "CLOTUREE"})

    assert reponse.status_code in (404, 405)  # aucune route de modification libre
    annee_active.refresh_from_db()
    assert annee_active.statut == AnneeAcademique.Statut.ACTIVE


# --- Spécialités et programme (F03) ----------------------------------------


def test_specialites(client_de, creer_utilisateur):
    reponse = client_de(creer_utilisateur(Role.ETUDIANT)).get("/api/v1/specialites/")

    assert reponse.status_code == 200
    assert [s["code"] for s in reponse.json()["results"]] == ["TC", "IR", "RC", "RT"]


def test_programme_filtre_par_semestre_et_specialite(client_de, creer_utilisateur, programme_s1):
    reponse = client_de(creer_utilisateur(Role.ENSEIGNANT)).get("/api/v1/ues/?semestre=1&specialite=TC")

    assert reponse.status_code == 200
    ues = reponse.json()["results"]
    assert [ue["code"] for ue in ues] == ["IT11", "IT15"]
    it11 = ues[0]
    assert it11["specialite"] == "TC"
    assert it11["categorie"] == "FONDAMENTALE"
    assert it11["credits"] == 5
    assert it11["valide_a"] == 10
    assert it11["niveau"] == 1
    analyse = it11["ecs"][0]
    assert analyse["code"] == "IT111"
    assert analyse["note_minimale"] == 10
    assert analyse["composantes"] == [{"type": "CC", "poids": 20}, {"type": "TP", "poids": 20}, {"type": "SN", "poids": 60}]


def test_programme_autre_specialite_vide(client_de, creer_utilisateur, programme_s1):
    reponse = client_de(creer_utilisateur(Role.ADMIN)).get("/api/v1/ues/?specialite=IR")

    assert reponse.json()["count"] == 0


UE_NOUVELLE = {"code": "IT16", "semestre": 1, "specialite": "TC", "categorie": "OPTIONNELLE", "credits": 2, "valide_a": 10}


def test_admin_ajoute_une_ue(client_de, admin):
    reponse = client_de(admin).post("/api/v1/ues/", UE_NOUVELLE, format="json")

    assert reponse.status_code == 201
    assert reponse.json()["ecs"] == []
    assert UE.objects.filter(code="IT16", specialite__code="TC").exists()


@pytest.mark.parametrize("role", NON_ADMIN)
def test_seul_l_admin_modifie_la_structure(client_de, creer_utilisateur, programme_s1, role):
    client = client_de(creer_utilisateur(role))
    ue = programme_s1["IT11"]
    ec = programme_s1["IT112"]

    assert client.post("/api/v1/ues/", UE_NOUVELLE, format="json").status_code == 403
    assert client.patch(f"/api/v1/ues/{ue.id}/", {"credits": 6}, format="json").status_code == 403
    assert client.post("/api/v1/ecs/", {}, format="json").status_code == 403
    assert client.patch(f"/api/v1/ecs/{ec.id}/", {"note_minimale": 12}, format="json").status_code == 403


def test_ue_code_deja_pris_dans_la_specialite_400(client_de, admin, programme_s1):
    reponse = client_de(admin).post("/api/v1/ues/", {**UE_NOUVELLE, "code": "IT11"}, format="json")

    assert reponse.status_code == 400
    assert list(reponse.json()["erreurs"]) == ["code"]


@pytest.mark.parametrize("semestre, specialite", [(1, "IR"), (4, "TC")])
def test_ue_specialite_incoherente_avec_le_semestre_400(client_de, admin, semestre, specialite):
    """Référentiel, partie 4 : tronc commun aux semestres 1 à 3, IR, RC ou RT ensuite."""
    reponse = client_de(admin).post(
        "/api/v1/ues/", {**UE_NOUVELLE, "semestre": semestre, "specialite": specialite}, format="json"
    )

    assert reponse.status_code == 400
    assert list(reponse.json()["erreurs"]) == ["specialite"]


def test_admin_modifie_une_ue(client_de, admin, programme_s1):
    ue = programme_s1["IT11"]

    reponse = client_de(admin).patch(f"/api/v1/ues/{ue.id}/", {"valide_a": 12}, format="json")

    assert reponse.status_code == 200
    ue.refresh_from_db()
    assert ue.valide_a == Decimal("12")


def test_admin_ajoute_un_ec(client_de, admin, programme_s1):
    corps = {
        "ue": programme_s1["IT11"].id,
        "code": "IT113",
        "intitule": "Probabilités",
        "note_minimale": 12,
        "composantes": [{"type": "CC", "poids": 40}, {"type": "SN", "poids": 60}],
    }

    reponse = client_de(admin).post("/api/v1/ecs/", corps, format="json")

    assert reponse.status_code == 201
    ec = EC.objects.get(code="IT113")
    assert ec.note_minimale == Decimal("12")
    assert ec.types_composantes == {"CC", "SN"}


def test_ec_sans_note_minimale_prend_le_parametre(client_de, admin, programme_s1):
    """RG-VAL-03 : 10 par défaut, valeur lue dans la table des paramètres."""
    Parametre.objects.filter(cle="note_minimale_ec").update(valeur="11")
    corps = {
        "ue": programme_s1["IT15"].id,
        "code": "IT154",
        "intitule": "Visite d'entreprise",
        "composantes": [{"type": "NOTE", "poids": 100}],
    }

    reponse = client_de(admin).post("/api/v1/ecs/", corps, format="json")

    assert reponse.status_code == 201
    assert EC.objects.get(code="IT154").note_minimale == Decimal("11")


@pytest.mark.parametrize(
    "composantes",
    [
        [{"type": "CC", "poids": 40}, {"type": "SN", "poids": 50}],
        [{"type": "CC", "poids": 20}, {"type": "TP", "poids": 20}, {"type": "SN", "poids": 70}],
    ],
)
def test_ec_total_des_poids_different_de_100_400(client_de, admin, programme_s1, composantes):
    """docs/api.md, POST /ecs/ : 400 total des poids différent de 100 (RG-NOT-02)."""
    corps = {"ue": programme_s1["IT11"].id, "code": "IT113", "intitule": "Probabilités", "composantes": composantes}

    reponse = client_de(admin).post("/api/v1/ecs/", corps, format="json")

    assert reponse.status_code == 400
    assert list(reponse.json()["erreurs"]) == ["composantes"]
    assert not EC.objects.filter(code="IT113").exists()


@pytest.mark.parametrize(
    "composantes",
    [
        [{"type": "CC", "poids": 40}, {"type": "CC", "poids": 60}],
        [{"type": "NOTE", "poids": 40}, {"type": "SN", "poids": 60}],
        [],
    ],
)
def test_ec_composantes_incoherentes_400(client_de, admin, programme_s1, composantes):
    corps = {"ue": programme_s1["IT11"].id, "code": "IT113", "intitule": "Probabilités", "composantes": composantes}

    reponse = client_de(admin).post("/api/v1/ecs/", corps, format="json")

    assert reponse.status_code == 400


def test_admin_modifie_les_poids_et_la_note_minimale_d_un_ec(client_de, admin, programme_s1):
    ec = programme_s1["IT112"]

    reponse = client_de(admin).patch(
        f"/api/v1/ecs/{ec.id}/",
        {"note_minimale": 12, "composantes": [{"type": "CC", "poids": 30}, {"type": "SN", "poids": 70}]},
        format="json",
    )

    assert reponse.status_code == 200
    ec.refresh_from_db()
    assert ec.note_minimale == Decimal("12")
    assert {c.type: c.poids for c in ec.composantes.all()} == {"CC": 30, "SN": 70}


def test_modifier_un_ec_avec_poids_faux_ne_change_rien(client_de, admin, programme_s1):
    ec = programme_s1["IT112"]

    reponse = client_de(admin).patch(
        f"/api/v1/ecs/{ec.id}/", {"composantes": [{"type": "CC", "poids": 30}, {"type": "SN", "poids": 60}]}, format="json"
    )

    assert reponse.status_code == 400
    assert {c.type: c.poids for c in ec.composantes.all()} == {"CC": 40, "SN": 60}


# --- Paramètres (F03) ------------------------------------------------------


def test_admin_lit_les_parametres(client_de, admin):
    reponse = client_de(admin).get("/api/v1/parametres/")

    assert reponse.status_code == 200
    parametres = reponse.json()
    assert parametres["note_eliminatoire"] == "7"
    assert parametres["credits_passage"] == "42"
    assert parametres["credits_annee"] == "60"


def test_admin_modifie_un_parametre(client_de, admin):
    reponse = client_de(admin).patch("/api/v1/parametres/", {"note_eliminatoire": "6.5"}, format="json")

    assert reponse.status_code == 200
    assert reponse.json()["note_eliminatoire"] == "6.5"
    assert Parametre.valeur_de("note_eliminatoire") == Decimal("6.5")


@pytest.mark.parametrize(
    "corps",
    [{"inconnu": "1"}, {"note_eliminatoire": "abc"}, {"note_eliminatoire": "21"}, {"credits_passage": "0"}, {"credits_passage": "61"}],
)
def test_parametre_invalide_400(client_de, admin, corps):
    reponse = client_de(admin).patch("/api/v1/parametres/", corps, format="json")

    assert reponse.status_code == 400
    assert list(reponse.json()["erreurs"]) == list(corps)
    assert Parametre.valeur_de("note_eliminatoire") == Decimal("7")


@pytest.mark.parametrize("role", NON_ADMIN)
def test_seul_l_admin_accede_aux_parametres(client_de, creer_utilisateur, role):
    client = client_de(creer_utilisateur(role))

    assert client.get("/api/v1/parametres/").status_code == 403
    assert client.patch("/api/v1/parametres/", {"note_eliminatoire": "5"}, format="json").status_code == 403


# --- Périodes (F18) --------------------------------------------------------

PERIODE = {"type": "SAISIE", "semestre": 1, "debut": "2026-11-02T00:00:00+01:00", "fin": "2026-12-18T23:59:00+01:00"}


def test_scolarite_cree_une_periode_dans_l_annee_active(client_de, scolarite, annee_active):
    reponse = client_de(scolarite).post("/api/v1/periodes/", PERIODE, format="json")

    assert reponse.status_code == 201
    assert reponse.json()["annee"] == annee_active.id
    assert reponse.json()["ouverte"] is False


def test_creer_une_periode_sans_annee_active_409(client_de, scolarite):
    reponse = client_de(scolarite).post("/api/v1/periodes/", PERIODE, format="json")

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "aucune_annee_active"


def test_creer_une_periode_fin_avant_debut_400(client_de, scolarite, annee_active):
    reponse = client_de(scolarite).post("/api/v1/periodes/", {**PERIODE, "fin": "2026-10-01T00:00:00+01:00"}, format="json")

    assert reponse.status_code == 400
    assert list(reponse.json()["erreurs"]) == ["fin"]


def test_scolarite_ouvre_puis_ferme_une_periode(client_de, scolarite, annee_active):
    periode = Periode.objects.create(annee=annee_active, type="SAISIE", semestre=1, debut=PERIODE["debut"], fin=PERIODE["fin"])
    client = client_de(scolarite)

    assert client.patch(f"/api/v1/periodes/{periode.id}/", {"ouverte": True}, format="json").json()["ouverte"] is True
    reponse = client.patch(f"/api/v1/periodes/{periode.id}/", {"ouverte": False, "type": "RATTRAPAGE"}, format="json")

    assert reponse.status_code == 200
    periode.refresh_from_db()
    assert periode.ouverte is False
    assert periode.type == "SAISIE"  # seuls ouverte, debut et fin se modifient


@pytest.mark.parametrize("role", [Role.ADMIN, Role.ENSEIGNANT, Role.ETUDIANT])
def test_seule_la_scolarite_gere_les_periodes(client_de, creer_utilisateur, annee_active, role):
    periode = Periode.objects.create(annee=annee_active, type="SAISIE", semestre=1, debut=PERIODE["debut"], fin=PERIODE["fin"])
    client = client_de(creer_utilisateur(role))

    assert client.post("/api/v1/periodes/", PERIODE, format="json").status_code == 403
    assert client.patch(f"/api/v1/periodes/{periode.id}/", {"ouverte": True}, format="json").status_code == 403
    assert client.get("/api/v1/periodes/").status_code == 200


def test_liste_des_periodes_de_l_annee_active_par_defaut(client_de, creer_utilisateur, annee_active):
    ancienne = AnneeAcademique.objects.create(
        libelle="2025-2026", date_debut="2025-09-15", date_fin="2026-07-17", statut=AnneeAcademique.Statut.CLOTUREE
    )
    Periode.objects.create(annee=annee_active, type="SAISIE", semestre=1, debut=PERIODE["debut"], fin=PERIODE["fin"])
    Periode.objects.create(annee=ancienne, type="SAISIE", semestre=1, debut="2025-11-01T00:00:00Z", fin="2025-12-18T00:00:00Z")
    client = client_de(creer_utilisateur(Role.ETUDIANT))

    assert client.get("/api/v1/periodes/").json()["count"] == 1
    assert client.get(f"/api/v1/periodes/?annee={ancienne.id}").json()["count"] == 1
