"""Utilisateur et rôles (F01, F02). Champs : docs/uml/02-classes.md, classe Utilisateur."""
import secrets

from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.db import models


class Role(models.TextChoices):
    CANDIDAT = "CANDIDAT", "Candidat"
    ETUDIANT = "ETUDIANT", "Étudiant"
    ENSEIGNANT = "ENSEIGNANT", "Enseignant"
    SCOLARITE = "SCOLARITE", "Scolarité"
    ADMIN = "ADMIN", "Administrateur"


# Comptes gérés par l'administrateur (F02) ; candidats et étudiants ont leur propre parcours.
ROLES_PERSONNEL = (Role.ENSEIGNANT, Role.SCOLARITE, Role.ADMIN)
CHOIX_ROLES_PERSONNEL = [(r.value, r.label) for r in ROLES_PERSONNEL]

# Sans 0/O, 1/l/I : le mot de passe provisoire est remis en main propre et recopié.
_ALPHABET_PROVISOIRE = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def generer_mot_de_passe_provisoire():
    """Mot de passe lisible du type « K7x-2mPq-9d » (9 caractères utiles)."""
    blocs = (3, 4, 2)
    return "-".join("".join(secrets.choice(_ALPHABET_PROVISOIRE) for _ in range(n)) for n in blocs)


class UtilisateurManager(BaseUserManager):
    use_in_migrations = True

    def get_by_natural_key(self, email):
        # RG-ADM-06 : l'e-mail est unique sans tenir compte de la casse.
        return self.get(email__iexact=email)

    def create_user(self, email, password=None, **champs):
        if not email:
            raise ValueError("L'adresse e-mail est obligatoire.")
        utilisateur = self.model(email=email, **champs)
        utilisateur.set_password(password)
        utilisateur.save(using=self._db)
        return utilisateur

    def create_superuser(self, email, password=None, **champs):
        """Utilisé par `manage.py createsuperuser` : crée un administrateur."""
        champs["role"] = Role.ADMIN
        champs.setdefault("mdp_provisoire", False)
        return self.create_user(email, password, **champs)


class Utilisateur(AbstractBaseUser):
    email = models.EmailField("e-mail", unique=True)
    nom = models.CharField("nom(s)", max_length=150)
    prenoms = models.CharField("prénom(s)", max_length=150)
    telephone = models.CharField("téléphone", max_length=30, blank=True)
    role = models.CharField("rôle", max_length=10, choices=Role.choices)
    mdp_provisoire = models.BooleanField("mot de passe provisoire", default=False)
    actif = models.BooleanField(default=True)
    date_creation = models.DateTimeField(auto_now_add=True)

    objects = UtilisateurManager()

    USERNAME_FIELD = "email"
    EMAIL_FIELD = "email"
    REQUIRED_FIELDS = ["nom", "prenoms"]

    class Meta:
        verbose_name = "utilisateur"
        ordering = ["nom", "prenoms"]

    def __str__(self):
        return f"{self.nom_complet} <{self.email}>"

    def save(self, *args, **kwargs):
        self.email = self.__class__.objects.normalize_email(self.email).strip().lower()
        super().save(*args, **kwargs)

    @property
    def is_active(self):
        """Nom attendu par Django et simplejwt : un compte désactivé ne peut plus se connecter."""
        return self.actif

    @property
    def nom_complet(self) -> str:
        """Forme complète « NOMS Prénoms » : listes, documents (design system, « Ton et rédaction »)."""
        return f"{self.nom.upper()} {self.prenoms}".strip()

    @property
    def nom_court(self) -> str:
        """Forme courte « Prénom NOM » : premier prénom, premier nom (barre du haut)."""
        prenom = self.prenoms.split()[0] if self.prenoms.split() else ""
        nom = self.nom.split()[0].upper() if self.nom.split() else ""
        return f"{prenom} {nom}".strip()

    def changer_mot_de_passe(self, nouveau):
        """F01 : le titulaire choisit son mot de passe ; il n'est plus provisoire (RG-ADM-08)."""
        self.set_password(nouveau)
        self.mdp_provisoire = False
        self.save(update_fields=["password", "mdp_provisoire"])

    def definir_mot_de_passe_provisoire(self):
        """RG-ADM-08 : création ou réinitialisation par l'administrateur. Renvoie le mot de passe en clair, une seule fois."""
        provisoire = generer_mot_de_passe_provisoire()
        self.set_password(provisoire)
        self.mdp_provisoire = True
        if self.pk:
            self.save(update_fields=["password", "mdp_provisoire"])
        return provisoire
