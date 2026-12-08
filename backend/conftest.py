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


# --- Notes (lot 4) : une classe d'ITT1 complète -----------------------------


@pytest.fixture
def creer_etudiant(creer_utilisateur):
    """Étudiant inscrit pour l'année donnée, placé dans une classe et un groupe de TP."""
    from datetime import date

    from scolarite.models import Etudiant, Inscription
    from structure.models import Specialite

    def _creer(annee, matricule, classe=None, groupe_tp=None, statut="VALIDEE", **champs):
        utilisateur = creer_utilisateur("ETUDIANT", **champs)
        etudiant = Etudiant.objects.create(utilisateur=utilisateur, matricule=matricule, date_naissance=date(2007, 1, 1))
        inscription = Inscription.proposer(etudiant, annee, niveau=1, specialite=Specialite.objects.get(code="TC"))
        inscription.classe, inscription.groupe_tp, inscription.statut = classe, groupe_tp, statut
        inscription.save()
        return etudiant

    return _creer


@pytest.fixture
def classe_itt1(annee_active, programme_s1, creer_utilisateur, creer_etudiant):
    """ITT1 · A avec G1 et G2, période de saisie du S1 ouverte, titulaire et encadrants de TP affectés."""
    from datetime import timedelta

    from django.utils import timezone

    from scolarite.models import Affectation, Section
    from structure.models import Periode, Specialite

    tc = Specialite.objects.get(code="TC")
    section = lambda nom, type_: Section.objects.create(annee=annee_active, niveau=1, specialite=tc, type=type_, nom=nom)  # noqa: E731
    a, g1, g2 = section("A", "CLASSE"), section("G1", "GROUPE_TP"), section("G2", "GROUPE_TP")
    maintenant = timezone.now()
    saisie = Periode.objects.create(
        annee=annee_active, type="SAISIE", semestre=1, debut=maintenant - timedelta(days=5), fin=maintenant + timedelta(days=10), ouverte=True
    )
    titulaire = creer_utilisateur("ENSEIGNANT", nom="NDONGO", prenoms="Paul")
    encadrant_g1 = creer_utilisateur("ENSEIGNANT", nom="EBODE", prenoms="Carine")
    encadrant_g2 = creer_utilisateur("ENSEIGNANT", nom="ATEBA", prenoms="Joseph")
    affecter = lambda ens, ec, sec, inter: Affectation.objects.create(enseignant=ens, ec=programme_s1[ec], section=sec, intervention=inter)  # noqa: E731
    return {
        "annee": annee_active,
        "A": a,
        "G1": g1,
        "G2": g2,
        "saisie": saisie,
        "titulaire": titulaire,
        "encadrant_g1": encadrant_g1,
        "encadrant_g2": encadrant_g2,
        "aff_analyse_A": affecter(titulaire, "IT111", a, "CLASSE"),
        "aff_algebre_A": affecter(titulaire, "IT112", a, "CLASSE"),
        "aff_sport_A": affecter(titulaire, "IT152", a, "CLASSE"),
        "aff_analyse_G1": affecter(encadrant_g1, "IT111", g1, "TP"),
        "aff_analyse_G2": affecter(encadrant_g2, "IT111", g2, "TP"),
        "e1": creer_etudiant(annee_active, "25T014", a, g1, nom="MBARGA ONANA", prenoms="Aïcha Laure"),
        "e2": creer_etudiant(annee_active, "25K027", a, g1, nom="NDZANA MBALLA", prenoms="Jean-Paul"),
        "e3": creer_etudiant(annee_active, "25F008", a, g2, nom="FOUDA ATANGANA", prenoms="Clarisse"),
        **programme_s1,
    }
