"""F02 : comptes du personnel, gérés par l'administrateur (RG-ADM-08)."""
import pytest

from comptes.models import Role, Utilisateur
from conftest import MOT_DE_PASSE

pytestmark = pytest.mark.django_db

NOUVEAU = {"nom": "EBODE", "prenoms": "Carine", "email": "carine.ebode@supptic.cm", "role": "ENSEIGNANT"}


@pytest.fixture
def admin(creer_utilisateur):
    return creer_utilisateur(Role.ADMIN, nom="MANGA", prenoms="Éric", email="eric.manga@supptic.cm")


# --- T-AZ-08 : la scolarité ne crée pas de compte du personnel -------------


def test_T_AZ_08_scolarite_cree_un_compte_du_personnel_403(client_de, creer_utilisateur):
    reponse = client_de(creer_utilisateur(Role.SCOLARITE)).post("/api/v1/comptes/", NOUVEAU)

    assert reponse.status_code == 403
    assert set(reponse.json()) == {"code", "detail", "erreurs"}
    assert reponse.json()["code"] == "permission_denied"
    assert not Utilisateur.objects.filter(email=NOUVEAU["email"]).exists()


@pytest.mark.parametrize("role", [Role.SCOLARITE, Role.ENSEIGNANT, Role.ETUDIANT, Role.CANDIDAT])
def test_seul_l_admin_accede_aux_comptes(client_de, creer_utilisateur, role):
    client = client_de(creer_utilisateur(role))

    assert client.get("/api/v1/comptes/").status_code == 403
    assert client.post("/api/v1/comptes/1/reinitialiser-mot-de-passe/").status_code == 403


# --- POST /comptes/ ------------------------------------------------------


def test_admin_cree_un_compte_avec_mot_de_passe_provisoire(client_de, admin):
    reponse = client_de(admin).post("/api/v1/comptes/", NOUVEAU)

    assert reponse.status_code == 201
    donnees = reponse.json()
    provisoire = donnees["mot_de_passe_provisoire"]
    assert len(provisoire.replace("-", "")) >= 8
    assert donnees["nom_complet"] == "EBODE Carine"
    assert donnees["mdp_provisoire"] is True
    assert donnees["actif"] is True

    compte = Utilisateur.objects.get(email="carine.ebode@supptic.cm")
    assert compte.role == Role.ENSEIGNANT
    assert compte.check_password(provisoire)


def test_le_compte_cree_peut_se_connecter_et_voit_mdp_provisoire(client, client_de, admin):
    provisoire = client_de(admin).post("/api/v1/comptes/", NOUVEAU).json()["mot_de_passe_provisoire"]
    client.credentials()

    reponse = client.post("/api/v1/auth/token/", {"identifiant": NOUVEAU["email"], "mot_de_passe": provisoire})

    assert reponse.status_code == 200
    assert reponse.json()["utilisateur"]["mdp_provisoire"] is True


def test_creer_un_compte_email_deja_utilise_400(client_de, admin, creer_utilisateur):
    """RG-ADM-06 : un compte par personne, e-mail unique (sans tenir compte de la casse)."""
    creer_utilisateur(email="carine.ebode@supptic.cm")

    reponse = client_de(admin).post("/api/v1/comptes/", {**NOUVEAU, "email": "Carine.Ebode@supptic.cm"})

    assert reponse.status_code == 400
    assert list(reponse.json()["erreurs"]) == ["email"]


@pytest.mark.parametrize("role", ["ETUDIANT", "CANDIDAT", "INCONNU"])
def test_creer_un_compte_hors_personnel_400(client_de, admin, role):
    reponse = client_de(admin).post("/api/v1/comptes/", {**NOUVEAU, "role": role})

    assert reponse.status_code == 400
    assert list(reponse.json()["erreurs"]) == ["role"]


def test_creer_un_compte_champs_obligatoires_400(client_de, admin):
    reponse = client_de(admin).post("/api/v1/comptes/", {})

    assert reponse.status_code == 400
    assert set(reponse.json()["erreurs"]) == {"nom", "prenoms", "email", "role"}


# --- GET /comptes/ -------------------------------------------------------


def test_liste_paginee_du_personnel_seulement(client_de, admin, creer_utilisateur):
    creer_utilisateur(Role.ENSEIGNANT)
    creer_utilisateur(Role.SCOLARITE)
    creer_utilisateur(Role.ETUDIANT)
    creer_utilisateur(Role.CANDIDAT)

    reponse = client_de(admin).get("/api/v1/comptes/")

    assert reponse.status_code == 200
    donnees = reponse.json()
    assert set(donnees) == {"count", "next", "previous", "results"}
    assert donnees["count"] == 3
    assert {c["role"] for c in donnees["results"]} == {"ADMIN", "ENSEIGNANT", "SCOLARITE"}


def test_liste_filtree_par_role_et_recherche(client_de, admin, creer_utilisateur):
    creer_utilisateur(Role.ENSEIGNANT, nom="ATEBA", prenoms="Joseph", email="joseph.ateba@supptic.cm")
    creer_utilisateur(Role.ENSEIGNANT, nom="FOUDA", prenoms="Alain", email="alain.fouda@supptic.cm")
    creer_utilisateur(Role.SCOLARITE, nom="ATEBA", prenoms="Marie", email="marie.ateba@supptic.cm")
    client = client_de(admin)

    assert client.get("/api/v1/comptes/?role=ENSEIGNANT").json()["count"] == 2
    resultats = client.get("/api/v1/comptes/?role=ENSEIGNANT&q=ateba").json()["results"]
    assert [c["email"] for c in resultats] == ["joseph.ateba@supptic.cm"]


def test_liste_par_pages_de_20(client_de, admin, creer_utilisateur):
    for _ in range(21):
        creer_utilisateur(Role.ENSEIGNANT)

    donnees = client_de(admin).get("/api/v1/comptes/").json()

    assert donnees["count"] == 22
    assert len(donnees["results"]) == 20
    assert donnees["next"] is not None


# --- PATCH /comptes/{id}/ -------------------------------------------------


def test_changer_le_role_d_un_compte(client_de, admin, creer_utilisateur):
    compte = creer_utilisateur(Role.ENSEIGNANT)

    reponse = client_de(admin).patch(f"/api/v1/comptes/{compte.id}/", {"role": "SCOLARITE"})

    assert reponse.status_code == 200
    assert reponse.json()["role"] == "SCOLARITE"
    compte.refresh_from_db()
    assert compte.role == Role.SCOLARITE


def test_desactiver_puis_reactiver_un_compte(client, client_de, admin, creer_utilisateur):
    compte = creer_utilisateur(Role.ENSEIGNANT, email="alain@supptic.cm")
    client_admin = client_de(admin)

    assert client_admin.patch(f"/api/v1/comptes/{compte.id}/", {"actif": False}).json()["actif"] is False
    client.credentials()
    assert client.post("/api/v1/auth/token/", {"identifiant": "alain@supptic.cm", "mot_de_passe": MOT_DE_PASSE}).status_code == 401

    client_admin = client_de(admin)
    assert client_admin.patch(f"/api/v1/comptes/{compte.id}/", {"actif": True}).json()["actif"] is True


def test_patch_ignore_les_autres_champs(client_de, admin, creer_utilisateur):
    compte = creer_utilisateur(Role.ENSEIGNANT, email="paul@supptic.cm")

    client_de(admin).patch(f"/api/v1/comptes/{compte.id}/", {"email": "pirate@x.cm", "mdp_provisoire": True})

    compte.refresh_from_db()
    assert compte.email == "paul@supptic.cm"
    assert compte.mdp_provisoire is False


def test_patch_vers_un_role_hors_personnel_400(client_de, admin, creer_utilisateur):
    compte = creer_utilisateur(Role.ENSEIGNANT)

    reponse = client_de(admin).patch(f"/api/v1/comptes/{compte.id}/", {"role": "ETUDIANT"})

    assert reponse.status_code == 400


def test_un_etudiant_n_est_pas_dans_le_perimetre_404(client_de, admin, creer_utilisateur):
    etudiant = creer_utilisateur(Role.ETUDIANT)

    reponse = client_de(admin).patch(f"/api/v1/comptes/{etudiant.id}/", {"actif": False})

    assert reponse.status_code == 404


@pytest.mark.parametrize("modification", [{"actif": False}, {"role": "ENSEIGNANT"}])
def test_admin_ne_peut_ni_se_desactiver_ni_changer_son_role_409(client_de, admin, modification):
    """Garde-fou validé avec l'équipe : ne jamais perdre le dernier accès administrateur."""
    reponse = client_de(admin).patch(f"/api/v1/comptes/{admin.id}/", modification)

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "propre_compte"
    admin.refresh_from_db()
    assert admin.actif is True
    assert admin.role == Role.ADMIN


def test_put_et_delete_non_autorises(client_de, admin, creer_utilisateur):
    compte = creer_utilisateur(Role.ENSEIGNANT)
    client = client_de(admin)

    assert client.put(f"/api/v1/comptes/{compte.id}/", NOUVEAU).status_code == 405
    assert client.delete(f"/api/v1/comptes/{compte.id}/").status_code == 405


# --- POST /comptes/{id}/reinitialiser-mot-de-passe/ -----------------------


def test_reinitialiser_le_mot_de_passe(client_de, admin, creer_utilisateur):
    compte = creer_utilisateur(Role.ENSEIGNANT)

    reponse = client_de(admin).post(f"/api/v1/comptes/{compte.id}/reinitialiser-mot-de-passe/")

    assert reponse.status_code == 200
    provisoire = reponse.json()["mot_de_passe_provisoire"]
    compte.refresh_from_db()
    assert compte.check_password(provisoire)
    assert not compte.check_password(MOT_DE_PASSE)
    assert compte.mdp_provisoire is True
