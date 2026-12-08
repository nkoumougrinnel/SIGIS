"""Utilisateur : formes du nom (design system) et mot de passe provisoire (RG-ADM-08)."""
import re

import pytest

from comptes.models import Role, Utilisateur, generer_mot_de_passe_provisoire


def test_formes_du_nom():
    utilisateur = Utilisateur(nom="Abena Mekongo", prenoms="Christelle Danielle", role=Role.CANDIDAT)

    assert utilisateur.nom_complet == "ABENA MEKONGO Christelle Danielle"
    assert utilisateur.nom_court == "Christelle ABENA"


def test_mot_de_passe_provisoire_lisible_et_aleatoire():
    mots = {generer_mot_de_passe_provisoire() for _ in range(50)}

    assert len(mots) == 50
    for mot in mots:
        assert re.fullmatch(r"[A-Za-z2-9]{3}-[A-Za-z2-9]{4}-[A-Za-z2-9]{2}", mot)
        assert not set("0O1lI") & set(mot)


@pytest.mark.django_db
def test_email_enregistre_en_minuscules():
    utilisateur = Utilisateur.objects.create_user("Paul.Ndongo@SUPPTIC.cm", "x" * 8, nom="N", prenoms="P", role=Role.ENSEIGNANT)

    assert utilisateur.email == "paul.ndongo@supptic.cm"


@pytest.mark.django_db
def test_createsuperuser_cree_un_administrateur():
    admin = Utilisateur.objects.create_superuser("admin@supptic.cm", "x" * 8, nom="MANGA", prenoms="Éric")

    assert admin.role == Role.ADMIN
    assert admin.mdp_provisoire is False
