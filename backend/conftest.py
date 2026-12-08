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


@pytest.fixture(autouse=True)
def _media_temporaire(settings, tmp_path):
    """Les fichiers déposés pendant les tests ne vont jamais dans le vrai MEDIA_ROOT."""
    settings.MEDIA_ROOT = tmp_path / "media"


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


# --- Structure (lot 2) : petit extrait réel du programme S1 ----------------


@pytest.fixture
def annee_active(db):
    from datetime import date

    from structure.models import AnneeAcademique

    return AnneeAcademique.objects.create(
        libelle="2026-2027", date_debut=date(2026, 9, 14), date_fin=date(2027, 7, 16), statut=AnneeAcademique.Statut.ACTIVE
    )


@pytest.fixture
def programme_s1(db):
    """UE IT11 (Analyse 1 avec TP, Algèbre 1 sans TP) et IT15 (Sport, note unique), tronc commun S1."""
    from decimal import Decimal

    from structure.models import EC, UE, Composante, Specialite

    tc = Specialite.objects.get(code="TC")

    def _ec(ue, code, intitule, ponderation):
        ec = EC.objects.create(ue=ue, code=code, intitule=intitule, note_minimale=Decimal("10"))
        for type_, poids in ponderation.items():
            Composante.objects.create(ec=ec, type=type_, poids=poids)
        return ec

    it11 = UE.objects.create(code="IT11", specialite=tc, semestre=1, categorie="FONDAMENTALE", credits=5, valide_a=Decimal("10"))
    it15 = UE.objects.create(code="IT15", specialite=tc, semestre=1, categorie="TRANSVERSALE", credits=4, valide_a=Decimal("10"))
    return {
        "IT11": it11,
        "IT15": it15,
        "IT111": _ec(it11, "IT111", "Analyse 1", {"CC": 20, "TP": 20, "SN": 60}),
        "IT112": _ec(it11, "IT112", "Algèbre 1", {"CC": 40, "SN": 60}),
        "IT152": _ec(it15, "IT152", "Sport", {"NOTE": 100}),
    }
