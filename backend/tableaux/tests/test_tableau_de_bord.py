"""F15 : tableau de bord par rôle (indicateurs[], taches[], calendrier[])."""
import pytest

from comptes.models import Role
from notes.models import Note
from scolarite.models import LigneInscription

pytestmark = pytest.mark.django_db

URL = "/api/v1/tableau-de-bord/"
TONS = {"neutre", "succes", "attente", "danger"}


def verifier_forme(donnees):
    assert set(donnees) >= {"indicateurs", "taches", "calendrier"}
    for i in donnees["indicateurs"]:
        assert set(i) == {"libelle", "valeur"}
    for t in donnees["taches"]:
        assert set(t) == {"titre", "detail", "statut", "lien"}
        assert t["statut"]["ton"] in TONS and t["lien"]["chemin"].startswith("/")
    for p in donnees["calendrier"]:
        assert set(p) == {"libelle", "debut", "fin"}


def valeurs(donnees):
    return {i["libelle"]: i["valeur"] for i in donnees["indicateurs"]}


def test_sans_jeton_401(client):
    assert client.get(URL).status_code == 401


def test_tableau_enseignant(client_de, classe_itt1):
    c = classe_itt1
    ligne = LigneInscription.objects.get(inscription__etudiant=c["e1"], ec=c["IT111"])
    Note.objects.create(ligne=ligne, type="SN", valeur=12, statut="BROUILLON")

    donnees = client_de(c["titulaire"]).get(URL).json()

    verifier_forme(donnees)
    assert valeurs(donnees)["Affectations"] == 3
    assert valeurs(donnees)["Étudiants suivis"] == 3
    sn = next(t for t in donnees["taches"] if t["titre"] == "SN à terminer")
    assert "IT111" in sn["detail"] and "1 / 3" in sn["detail"]
    assert sn["lien"]["chemin"] == f"/mes-affectations/{c['aff_analyse_A'].id}?type=SN"
    assert donnees["calendrier"][0]["libelle"].startswith("Saisie")


def test_tableau_enseignant_limite_a_ses_affectations(client_de, classe_itt1):
    donnees = client_de(classe_itt1["encadrant_g1"]).get(URL).json()
    assert valeurs(donnees)["Affectations"] == 1
    assert valeurs(donnees)["Étudiants suivis"] == 2  # e1 et e2 en G1


def test_tableau_admin(client_de, creer_utilisateur, classe_itt1):
    classe_itt1["aff_algebre_A"].delete()

    donnees = client_de(creer_utilisateur(Role.ADMIN)).get(URL).json()

    verifier_forme(donnees)
    assert valeurs(donnees)["Étudiants inscrits"] == 3
    assert valeurs(donnees)["Enseignants actifs"] == 3
    ec_manquant = next(t for t in donnees["taches"] if "sans titulaire" in t["titre"])
    assert ec_manquant["statut"]["ton"] == "danger" and ec_manquant["lien"]["chemin"] == "/affectations"
    assert "IT112" in ec_manquant["detail"]


def test_tableau_scolarite(client_de, creer_utilisateur, classe_itt1):
    c = classe_itt1
    ligne = LigneInscription.objects.get(inscription__etudiant=c["e1"], ec=c["IT111"])
    Note.objects.create(ligne=ligne, type="SN", valeur=12, statut="SOUMISE")

    donnees = client_de(creer_utilisateur(Role.SCOLARITE)).get(URL).json()

    verifier_forme(donnees)
    assert valeurs(donnees)["Composantes à publier"] == 1
    assert any(t["lien"]["chemin"] == "/notes" for t in donnees["taches"])


def test_tableau_etudiant_ne_montre_que_le_publie(client_de, classe_itt1):
    c = classe_itt1
    ligne = LigneInscription.objects.get(inscription__etudiant=c["e1"], ec=c["IT152"])
    Note.objects.create(ligne=ligne, type="NOTE", valeur=15, statut="SOUMISE")

    donnees = client_de(c["e1"].utilisateur).get(URL).json()

    verifier_forme(donnees)
    assert valeurs(donnees)["Matricule"] == "25T014"
    assert valeurs(donnees)["Moyenne du semestre"] is None


def test_tableau_candidat(client_de, creer_utilisateur):
    donnees = client_de(creer_utilisateur(Role.CANDIDAT)).get(URL).json()
    verifier_forme(donnees)
