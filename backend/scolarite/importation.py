"""Import des étudiants déjà inscrits, sans passer par l'admission (F20).

Colonnes attendues (en-tête, séparateur « ; » ou « , », UTF-8) : voir COLONNES.
Tout ou rien : la confirmation n'écrit rien si une ligne est en erreur.
"""
import csv
import io
from datetime import date, datetime

from django.db import transaction

from comptes.models import Role, Utilisateur
from structure.models import Specialite

from .models import FORMAT_MATRICULE, Etudiant, Inscription

COLONNES = ["matricule", "nom", "prenoms", "date_naissance", "email", "telephone", "niveau", "specialite"]
COLONNES_OBLIGATOIRES = [c for c in COLONNES if c != "telephone"]
# Référentiel, F20 : étudiants déjà inscrits en niveaux 2 et 3 (le niveau 1 passe par l'admission).
NIVEAUX_IMPORTABLES = (2, 3)


class ColonnesManquantes(Exception):
    def __init__(self, manquantes):
        super().__init__(", ".join(manquantes))
        self.manquantes = manquantes


def lire_csv(fichier):
    """Renvoie les lignes du fichier sous forme de dictionnaires ; lève ColonnesManquantes."""
    contenu = fichier.read()
    if isinstance(contenu, bytes):
        contenu = contenu.decode("utf-8-sig")
    premiere = contenu.splitlines()[0] if contenu.strip() else ""
    separateur = ";" if premiere.count(";") > premiere.count(",") else ","
    lecteur = csv.DictReader(io.StringIO(contenu), delimiter=separateur)
    entetes = [(e or "").strip().lower() for e in (lecteur.fieldnames or [])]
    manquantes = [c for c in COLONNES_OBLIGATOIRES if c not in entetes]
    if manquantes:
        raise ColonnesManquantes(manquantes)
    lignes = []
    for brute in lecteur:
        lignes.append({(cle or "").strip().lower(): (valeur or "").strip() for cle, valeur in brute.items()})
    return lignes


def _date(valeur):
    for format_ in ("%Y-%m-%d", "%d/%m/%Y"):
        try:
            return datetime.strptime(valeur, format_).date()
        except ValueError:
            continue
    return None


def analyser(lignes):
    """Rapport ligne par ligne : [{ligne, matricule, nom_complet, erreurs, donnees}]."""
    specialites = {s.code: s for s in Specialite.objects.all()}
    matricules_vus, emails_vus = set(), set()
    rapport = []
    for numero, ligne in enumerate(lignes, start=2):  # ligne 1 = en-tête
        erreurs = []
        matricule = ligne.get("matricule", "").upper()
        email = ligne.get("email", "").lower()
        if not FORMAT_MATRICULE.match(matricule):
            erreurs.append("Matricule invalide (ex. 25T014).")
        elif matricule in matricules_vus or Etudiant.objects.filter(matricule=matricule).exists():
            erreurs.append("Ce matricule existe déjà.")
        if not ligne.get("nom") or not ligne.get("prenoms"):
            erreurs.append("Nom et prénoms obligatoires.")
        if "@" not in email or "." not in email.split("@")[-1]:
            erreurs.append("Adresse e-mail invalide.")
        elif email in emails_vus or Utilisateur.objects.filter(email__iexact=email).exists():
            erreurs.append("Cette adresse e-mail est déjà utilisée.")
        naissance = _date(ligne.get("date_naissance", ""))
        if naissance is None or naissance >= date.today():
            erreurs.append("Date de naissance invalide (AAAA-MM-JJ ou JJ/MM/AAAA).")
        try:
            niveau = int(ligne.get("niveau", ""))
        except ValueError:
            niveau = None
        if niveau not in NIVEAUX_IMPORTABLES:
            erreurs.append("Niveau 2 ou 3 attendu.")
        specialite = specialites.get(ligne.get("specialite", "").upper())
        if specialite is None:
            erreurs.append("Spécialité inconnue (TC, IR, RC ou RT).")
        elif niveau == 3 and specialite.code == Specialite.Code.TC:
            # Référentiel, partie 4 : le tronc commun s'arrête au semestre 3.
            erreurs.append("Le niveau 3 n'a pas de tronc commun : IR, RC ou RT.")
        matricules_vus.add(matricule)
        emails_vus.add(email)
        rapport.append(
            {
                "ligne": numero,
                "matricule": matricule,
                "nom_complet": f"{ligne.get('nom', '').upper()} {ligne.get('prenoms', '')}".strip(),
                "erreurs": erreurs,
                "donnees": {
                    "matricule": matricule,
                    "nom": ligne.get("nom", ""),
                    "prenoms": ligne.get("prenoms", ""),
                    "email": email,
                    "telephone": ligne.get("telephone", ""),
                    "date_naissance": naissance,
                    "niveau": niveau,
                    "specialite": specialite,
                },
            }
        )
    return rapport


@transaction.atomic
def importer(rapport, annee):
    """Crée comptes, fiches et inscriptions proposées ; renvoie les mots de passe provisoires par ligne."""
    for entree in rapport:
        d = entree["donnees"]
        utilisateur = Utilisateur(
            email=d["email"], nom=d["nom"], prenoms=d["prenoms"], telephone=d["telephone"], role=Role.ETUDIANT
        )
        # Comme pour le personnel (RG-ADM-08) : mot de passe provisoire, remis une fois.
        entree["mot_de_passe_provisoire"] = utilisateur.definir_mot_de_passe_provisoire()
        utilisateur.save()
        etudiant = Etudiant.objects.create(utilisateur=utilisateur, matricule=d["matricule"], date_naissance=d["date_naissance"])
        Inscription.proposer(etudiant, annee, niveau=d["niveau"], specialite=d["specialite"])
    return rapport
