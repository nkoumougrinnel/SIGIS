"""F01 : connexion, jetons, mon compte, changement du mot de passe."""
from datetime import timedelta

import pytest
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

from comptes.models import Role
from conftest import MOT_DE_PASSE

pytestmark = pytest.mark.django_db

CLES_ERREUR = {"code", "detail", "erreurs"}


# --- POST /auth/token/ ----------------------------------------------------


def test_connexion_par_email_renvoie_jetons_et_utilisateur(client, creer_utilisateur):
    utilisateur = creer_utilisateur(Role.ENSEIGNANT, email="paul.ndongo@supptic.cm", nom="NDONGO ESSOMBA", prenoms="Paul Arnaud")

    reponse = client.post("/api/v1/auth/token/", {"identifiant": "paul.ndongo@supptic.cm", "mot_de_passe": MOT_DE_PASSE})

    assert reponse.status_code == 200
    donnees = reponse.json()
    assert set(donnees) == {"access", "refresh", "utilisateur"}
    assert donnees["utilisateur"] == {
        "id": utilisateur.id,
        "role": "ENSEIGNANT",
        "nom_court": "Paul NDONGO",
        "mdp_provisoire": False,
    }


def test_connexion_ignore_la_casse_de_l_email(client, creer_utilisateur):
    creer_utilisateur(email="ruth.biyong@supptic.cm")

    reponse = client.post("/api/v1/auth/token/", {"identifiant": "  Ruth.Biyong@SUPPTIC.cm ", "mot_de_passe": MOT_DE_PASSE})

    assert reponse.status_code == 200


@pytest.mark.parametrize(
    "identifiant, mot_de_passe",
    [("inconnu@supptic.cm", MOT_DE_PASSE), ("paul@supptic.cm", "mauvais")],
)
def test_connexion_refusee_401_meme_message(client, creer_utilisateur, identifiant, mot_de_passe):
    creer_utilisateur(email="paul@supptic.cm")

    reponse = client.post("/api/v1/auth/token/", {"identifiant": identifiant, "mot_de_passe": mot_de_passe})

    assert reponse.status_code == 401
    assert reponse.json() == {"code": "identifiants_invalides", "detail": "Identifiant ou mot de passe incorrect.", "erreurs": {}}


def test_connexion_d_un_compte_desactive_refusee(client, creer_utilisateur):
    creer_utilisateur(email="alain@supptic.cm", actif=False)

    reponse = client.post("/api/v1/auth/token/", {"identifiant": "alain@supptic.cm", "mot_de_passe": MOT_DE_PASSE})

    assert reponse.status_code == 401
    assert reponse.json()["code"] == "identifiants_invalides"


def test_connexion_sans_champs_400(client):
    reponse = client.post("/api/v1/auth/token/", {})

    assert reponse.status_code == 400
    assert set(reponse.json()["erreurs"]) == {"identifiant", "mot_de_passe"}


# --- POST /auth/token/refresh/ --------------------------------------------


def test_rafraichir_le_jeton(client, creer_utilisateur):
    refresh = RefreshToken.for_user(creer_utilisateur())

    reponse = client.post("/api/v1/auth/token/refresh/", {"refresh": str(refresh)})

    assert reponse.status_code == 200
    assert "access" in reponse.json()


def test_rafraichir_avec_un_jeton_expire_401(client, creer_utilisateur):
    refresh = RefreshToken.for_user(creer_utilisateur())
    refresh.set_exp(lifetime=-timedelta(seconds=1))

    reponse = client.post("/api/v1/auth/token/refresh/", {"refresh": str(refresh)})

    assert reponse.status_code == 401
    assert set(reponse.json()) == CLES_ERREUR
    assert reponse.json()["code"] == "token_not_valid"


def test_rafraichir_pour_un_compte_desactive_401(client, creer_utilisateur):
    utilisateur = creer_utilisateur()
    refresh = RefreshToken.for_user(utilisateur)
    utilisateur.actif = False
    utilisateur.save()

    reponse = client.post("/api/v1/auth/token/refresh/", {"refresh": str(refresh)})

    assert reponse.status_code == 401


# --- T-AZ-09 : sans jeton ou jeton expiré → 401 ---------------------------


def test_T_AZ_09_sans_jeton_401(client):
    reponse = client.get("/api/v1/auth/moi/")

    assert reponse.status_code == 401
    assert set(reponse.json()) == CLES_ERREUR
    assert reponse.json()["code"] == "not_authenticated"


def test_T_AZ_09_jeton_expire_401(client, creer_utilisateur):
    jeton = AccessToken.for_user(creer_utilisateur())
    jeton.set_exp(lifetime=-timedelta(seconds=1))
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {jeton}")

    reponse = client.get("/api/v1/auth/moi/")

    assert reponse.status_code == 401
    assert reponse.json()["code"] == "token_not_valid"
    assert reponse.json()["erreurs"] == {}


def test_T_AZ_09_jeton_expire_sur_une_route_admin_401(client, creer_utilisateur):
    jeton = AccessToken.for_user(creer_utilisateur(Role.ADMIN))
    jeton.set_exp(lifetime=-timedelta(seconds=1))
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {jeton}")

    assert client.get("/api/v1/comptes/").status_code == 401


def test_jeton_d_un_compte_desactive_refuse_401(client_de, creer_utilisateur):
    utilisateur = creer_utilisateur()
    client = client_de(utilisateur)
    utilisateur.actif = False
    utilisateur.save()

    assert client.get("/api/v1/auth/moi/").status_code == 401


# --- GET /auth/moi/ -------------------------------------------------------


def test_moi_renvoie_identite_role_et_mdp_provisoire(client_de, creer_utilisateur):
    utilisateur = creer_utilisateur(Role.SCOLARITE, nom="BIYONG", prenoms="Ruth Esther", mdp_provisoire=True)

    reponse = client_de(utilisateur).get("/api/v1/auth/moi/")

    assert reponse.status_code == 200
    donnees = reponse.json()
    assert donnees["role"] == "SCOLARITE"
    assert donnees["role_libelle"] == "Scolarité"
    assert donnees["nom_complet"] == "BIYONG Ruth Esther"
    assert donnees["nom_court"] == "Ruth BIYONG"
    assert donnees["mdp_provisoire"] is True
    assert "password" not in donnees


# --- POST /auth/mot-de-passe/ ---------------------------------------------


def test_changer_son_mot_de_passe_204_et_plus_provisoire(client_de, creer_utilisateur):
    utilisateur = creer_utilisateur(mdp_provisoire=True)

    reponse = client_de(utilisateur).post(
        "/api/v1/auth/mot-de-passe/", {"actuel": MOT_DE_PASSE, "nouveau": "nouveau-mdp-solide"}
    )

    assert reponse.status_code == 204
    utilisateur.refresh_from_db()
    assert utilisateur.check_password("nouveau-mdp-solide")
    assert utilisateur.mdp_provisoire is False


def test_changer_mot_de_passe_actuel_faux_400(client_de, creer_utilisateur):
    reponse = client_de(creer_utilisateur()).post(
        "/api/v1/auth/mot-de-passe/", {"actuel": "faux", "nouveau": "nouveau-mdp-solide"}
    )

    assert reponse.status_code == 400
    assert reponse.json()["erreurs"] == {"actuel": ["Le mot de passe actuel est incorrect."]}


def test_changer_mot_de_passe_trop_court_400(client_de, creer_utilisateur):
    """RG-ADM-08 / docs/api.md : 8 caractères au moins."""
    reponse = client_de(creer_utilisateur()).post(
        "/api/v1/auth/mot-de-passe/", {"actuel": MOT_DE_PASSE, "nouveau": "court"}
    )

    assert reponse.status_code == 400
    assert list(reponse.json()["erreurs"]) == ["nouveau"]
