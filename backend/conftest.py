"""Fixtures communes aux tests du backend."""
import pytest
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from comptes.models import Role, Utilisateur

MOT_DE_PASSE = "motdepasse-test"


@pytest.fixture(autouse=True)
def _hachage_rapide(settings):
    """Les tests n'ont pas besoin d'un hachage coûteux des mots de passe."""
    settings.PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]


@pytest.fixture
def client():
    return APIClient()


@pytest.fixture
def creer_utilisateur(db):
    """Crée un utilisateur ; tous ont le mot de passe MOT_DE_PASSE."""
    compteur = {"n": 0}

    def _creer(role=Role.ENSEIGNANT, **champs):
        compteur["n"] += 1
        champs.setdefault("email", f"{role.lower()}{compteur['n']}@supptic.cm")
        champs.setdefault("nom", "NDONGO")
        champs.setdefault("prenoms", "Paul")
        return Utilisateur.objects.create_user(password=MOT_DE_PASSE, role=role, **champs)

    return _creer


@pytest.fixture
def client_de(client):
    """Renvoie un client authentifié par JWT (en-tête Bearer) pour un utilisateur donné."""

    def _client(utilisateur):
        jeton = RefreshToken.for_user(utilisateur).access_token
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {jeton}")
        return client

    return _client
