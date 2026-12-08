from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.tokens import RefreshToken

from .models import CHOIX_ROLES_PERSONNEL, Utilisateur


class UtilisateurConnecteSerializer(serializers.ModelSerializer):
    """Résumé renvoyé à la connexion (docs/api.md, POST /auth/token/)."""

    class Meta:
        model = Utilisateur
        fields = ["id", "role", "nom_court", "mdp_provisoire"]


class ConnexionSerializer(serializers.Serializer):
    """F01 : connexion de tous les clients (web, Android, Postman)."""

    identifiant = serializers.CharField(help_text="E-mail ou matricule")
    mot_de_passe = serializers.CharField(trim_whitespace=False, write_only=True)

    def validate(self, attrs):
        identifiant = attrs["identifiant"].strip()
        if "@" not in identifiant:
            # F01 : un identifiant sans « @ » est un matricule d'étudiant (ex. 25T014).
            from scolarite.models import Etudiant

            etudiant = Etudiant.objects.select_related("utilisateur").filter(matricule__iexact=identifiant).first()
            identifiant = etudiant.utilisateur.email if etudiant else ""
        utilisateur = authenticate(
            self.context.get("request"),
            email=identifiant,
            password=attrs["mot_de_passe"],
        ) if identifiant else None
        if utilisateur is None:
            # Même message que le compte soit inconnu, désactivé ou le mot de passe faux.
            raise AuthenticationFailed("Identifiant ou mot de passe incorrect.", code="identifiants_invalides")
        jeton = RefreshToken.for_user(utilisateur)
        return {
            "access": str(jeton.access_token),
            "refresh": str(jeton),
            "utilisateur": UtilisateurConnecteSerializer(utilisateur).data,
        }


class MoiSerializer(serializers.ModelSerializer):
    """GET /auth/moi/ : identité, rôle, mdp_provisoire."""

    role_libelle = serializers.CharField(source="get_role_display", read_only=True)

    class Meta:
        model = Utilisateur
        fields = [
            "id",
            "email",
            "nom",
            "prenoms",
            "nom_complet",
            "nom_court",
            "telephone",
            "role",
            "role_libelle",
            "mdp_provisoire",
        ]
        read_only_fields = fields


class ChangementMotDePasseSerializer(serializers.Serializer):
    """POST /auth/mot-de-passe/ (F01, RG-ADM-08)."""

    actuel = serializers.CharField(trim_whitespace=False, write_only=True)
    nouveau = serializers.CharField(trim_whitespace=False, write_only=True)

    def validate_actuel(self, valeur):
        if not self.context["request"].user.check_password(valeur):
            raise serializers.ValidationError("Le mot de passe actuel est incorrect.")
        return valeur

    def validate_nouveau(self, valeur):
        # Règle de longueur (8 caractères au moins) : AUTH_PASSWORD_VALIDATORS.
        validate_password(valeur, self.context["request"].user)
        return valeur


class CompteSerializer(serializers.ModelSerializer):
    """Compte du personnel tel que le voit l'administrateur (F02)."""

    role = serializers.ChoiceField(choices=CHOIX_ROLES_PERSONNEL)
    role_libelle = serializers.CharField(source="get_role_display", read_only=True)

    class Meta:
        model = Utilisateur
        fields = [
            "id",
            "nom",
            "prenoms",
            "nom_complet",
            "email",
            "telephone",
            "role",
            "role_libelle",
            "actif",
            "mdp_provisoire",
            "date_creation",
        ]
        read_only_fields = ["id", "nom_complet", "role_libelle", "actif", "mdp_provisoire", "date_creation"]
        extra_kwargs = {"telephone": {"required": False}}

    def validate_email(self, valeur):
        # RG-ADM-06 : un compte par personne, e-mail unique sans tenir compte de la casse.
        valeur = valeur.strip().lower()
        if Utilisateur.objects.filter(email__iexact=valeur).exists():
            raise serializers.ValidationError("Un compte existe déjà avec cette adresse e-mail.")
        return valeur

    def create(self, donnees):
        utilisateur = Utilisateur(**donnees)
        # RG-ADM-08 : créé avec un mot de passe provisoire, à changer à la première connexion.
        self.mot_de_passe_provisoire = utilisateur.definir_mot_de_passe_provisoire()
        utilisateur.save()
        return utilisateur


class ModificationCompteSerializer(serializers.ModelSerializer):
    """PATCH /comptes/{id}/ : changer le rôle, désactiver ou réactiver."""

    role = serializers.ChoiceField(choices=CHOIX_ROLES_PERSONNEL, required=False)

    class Meta:
        model = Utilisateur
        fields = ["role", "actif"]
        extra_kwargs = {"actif": {"required": False}}


class MotDePasseProvisoireSerializer(serializers.Serializer):
    mot_de_passe_provisoire = serializers.CharField(read_only=True)

