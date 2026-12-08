from pathlib import Path

from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken

from comptes.models import Role, Utilisateur
from structure.models import AnneeAcademique, Parametre, liste_parametre

from .models import Candidature, Piece, VagueAdmission

MESSAGE_CODE_INVALIDE = "Code d'accès invalide ou admission fermée."


class VaguePubliqueSerializer(serializers.Serializer):
    """GET /admission/vague/ : jamais le code."""

    annee = serializers.CharField(source="annee.libelle")
    ouverte = serializers.BooleanField()
    fin = serializers.DateTimeField()


class VagueCodeSerializer(serializers.ModelSerializer):
    """GET /admission/vague/code/ (Scolarité) : code, debut, fin, active."""

    code = serializers.CharField(source="code_acces", read_only=True)
    annee = serializers.PrimaryKeyRelatedField(queryset=AnneeAcademique.objects.all(), required=False)
    annee_libelle = serializers.CharField(source="annee.libelle", read_only=True)
    ouverte = serializers.BooleanField(read_only=True)

    class Meta:
        model = VagueAdmission
        fields = ["id", "annee", "annee_libelle", "code", "debut", "fin", "active", "ouverte"]
        read_only_fields = ["id"]

    def validate(self, attrs):
        debut = attrs.get("debut", getattr(self.instance, "debut", None))
        fin = attrs.get("fin", getattr(self.instance, "fin", None))
        if debut is None or fin is None:
            raise serializers.ValidationError({"fin": ["Les dates de début et de fin sont obligatoires."]})
        if debut >= fin:
            raise serializers.ValidationError({"fin": ["La fin doit suivre le début."]})
        return attrs


class CreationCompteCandidatSerializer(serializers.Serializer):
    """POST /admission/comptes/ (F06, RG-ADM-07)."""

    code_acces = serializers.CharField(write_only=True)
    nom = serializers.CharField(max_length=150)
    prenoms = serializers.CharField(max_length=150)
    date_naissance = serializers.DateField()
    telephone = serializers.CharField(max_length=30, required=False, allow_blank=True)
    email = serializers.EmailField()
    mot_de_passe = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_code_acces(self, valeur):
        # RG-ADM-07 : message unique, sans dire si le code est faux, désactivé ou hors période.
        vague = VagueAdmission.pour_code(valeur)
        if vague is None:
            raise serializers.ValidationError(MESSAGE_CODE_INVALIDE, code="code_acces_invalide")
        self.vague = vague
        return valeur

    def validate_email(self, valeur):
        # RG-ADM-06 : un compte par personne.
        valeur = valeur.strip().lower()
        if Utilisateur.objects.filter(email__iexact=valeur).exists():
            raise serializers.ValidationError("Un compte existe déjà avec cette adresse e-mail.")
        return valeur

    def validate_mot_de_passe(self, valeur):
        validate_password(valeur)
        return valeur

    @transaction.atomic
    def create(self, donnees):
        utilisateur = Utilisateur.objects.create_user(
            email=donnees["email"],
            password=donnees["mot_de_passe"],
            nom=donnees["nom"],
            prenoms=donnees["prenoms"],
            telephone=donnees.get("telephone", ""),
            role=Role.CANDIDAT,
        )
        Candidature.objects.create(utilisateur=utilisateur, vague=self.vague, date_naissance=donnees["date_naissance"])
        jeton = RefreshToken.for_user(utilisateur)
        return {"access": str(jeton.access_token), "refresh": str(jeton)}


class PieceSerializer(serializers.ModelSerializer):
    avis_libelle = serializers.CharField(source="get_avis_display", read_only=True)
    taille = serializers.SerializerMethodField()

    class Meta:
        model = Piece
        fields = ["id", "type", "nom_original", "taille", "avis", "avis_libelle", "motif", "deposee_le"]

    def get_taille(self, piece) -> int | None:
        try:
            return piece.fichier.size
        except (OSError, ValueError):
            return None


class DepotPieceSerializer(serializers.Serializer):
    """POST /candidatures/moi/pieces/ : multipart type, fichier (formats et taille : paramètres)."""

    type = serializers.CharField()
    fichier = serializers.FileField()

    def validate_type(self, valeur):
        valeur = valeur.strip().upper()
        types = liste_parametre("pieces_obligatoires")
        if valeur not in types:
            raise serializers.ValidationError("Type de pièce inconnu. Types attendus : " + ", ".join(types) + ".")
        return valeur

    def validate_fichier(self, fichier):
        formats = liste_parametre("pieces_formats")
        extension = Path(fichier.name).suffix.lstrip(".").upper()
        # JPEG est la même chose que JPG.
        if extension == "JPEG":
            extension = "JPG"
        if extension not in formats:
            raise serializers.ValidationError("Format refusé. Formats acceptés : " + ", ".join(formats) + ".")
        taille_max = Parametre.valeur_de("pieces_taille_max_mo")
        if fichier.size > taille_max * 1024 * 1024:
            raise serializers.ValidationError(f"Fichier trop volumineux : {taille_max} Mo au plus.")
        return fichier


class AvisPieceSerializer(serializers.ModelSerializer):
    """PATCH /candidatures/{id}/pieces/{pid}/ : avis, motif si non conforme (RG-ADM-03)."""

    avis = serializers.ChoiceField(choices=[Piece.Avis.CONFORME, Piece.Avis.NON_CONFORME])

    class Meta:
        model = Piece
        fields = ["avis", "motif"]
        extra_kwargs = {"motif": {"required": False}}

    def validate(self, attrs):
        if attrs["avis"] == Piece.Avis.NON_CONFORME and not attrs.get("motif", "").strip():
            raise serializers.ValidationError({"motif": ["Le motif est obligatoire pour une pièce non conforme."]})
        if attrs["avis"] == Piece.Avis.CONFORME:
            attrs["motif"] = ""
        return attrs


class MotifSerializer(serializers.Serializer):
    """Rejet ou demande de complément : motif écrit obligatoire (RG-ADM-03)."""

    motif = serializers.CharField()


class CandidatureSerializer(serializers.ModelSerializer):
    """Dossier vu par le candidat (GET /candidatures/moi/) ou la scolarité."""

    nom = serializers.CharField(source="utilisateur.nom")
    prenoms = serializers.CharField(source="utilisateur.prenoms")
    nom_complet = serializers.CharField(source="utilisateur.nom_complet", read_only=True)
    email = serializers.EmailField(source="utilisateur.email", read_only=True)
    telephone = serializers.CharField(source="utilisateur.telephone", allow_blank=True)
    annee = serializers.CharField(source="vague.annee.libelle", read_only=True)
    statut_libelle = serializers.CharField(source="get_statut_display", read_only=True)
    pieces = PieceSerializer(many=True, read_only=True)
    pieces_attendues = serializers.SerializerMethodField()
    matricule = serializers.CharField(source="etudiant.matricule", read_only=True, default=None)

    class Meta:
        model = Candidature
        fields = [
            "id",
            "nom",
            "prenoms",
            "nom_complet",
            "email",
            "telephone",
            "date_naissance",
            "annee",
            "statut",
            "statut_libelle",
            "motif",
            "soumise_le",
            "matricule",
            "pieces_attendues",
            "pieces",
        ]
        read_only_fields = ["id", "statut", "motif", "soumise_le"]

    def get_pieces_attendues(self, candidature) -> list[str]:
        return liste_parametre("pieces_obligatoires")


class ModificationCandidatureSerializer(CandidatureSerializer):
    """PATCH /candidatures/moi/ : champs d'identité seulement."""

    class Meta(CandidatureSerializer.Meta):
        extra_kwargs = {f: {"required": False} for f in ["nom", "prenoms", "telephone", "date_naissance"]}

    def update(self, candidature, donnees):
        identite = donnees.pop("utilisateur", {})
        utilisateur = candidature.utilisateur
        for champ, valeur in identite.items():
            setattr(utilisateur, champ, valeur)
        utilisateur.save()
        if "date_naissance" in donnees:
            candidature.date_naissance = donnees["date_naissance"]
            candidature.save(update_fields=["date_naissance"])
        return candidature


class CandidatureListeSerializer(serializers.ModelSerializer):
    """GET /candidatures/ (Scolarité)."""

    nom_complet = serializers.CharField(source="utilisateur.nom_complet")
    nb_pieces = serializers.IntegerField()
    nb_conformes = serializers.IntegerField()
    nb_attendues = serializers.SerializerMethodField()

    class Meta:
        model = Candidature
        fields = ["id", "nom_complet", "date_naissance", "statut", "soumise_le", "nb_pieces", "nb_conformes", "nb_attendues"]

    def get_nb_attendues(self, candidature) -> int:
        return len(liste_parametre("pieces_obligatoires"))


class CandidatureDetailSerializer(CandidatureSerializer):
    """GET /candidatures/{id}/ : identité, pièces, historique."""

    historique = serializers.SerializerMethodField()

    class Meta(CandidatureSerializer.Meta):
        fields = [*CandidatureSerializer.Meta.fields, "historique"]

    def get_historique(self, candidature) -> list[dict]:
        evenements = []
        precedent = None
        for version in candidature.history.select_related("history_user").order_by("history_date", "history_id"):
            if version.statut != precedent:
                evenements.append(
                    {
                        "le": version.history_date,
                        "statut": version.statut,
                        "par": version.history_user.nom_complet if version.history_user else None,
                    }
                )
                precedent = version.statut
        return evenements


class ValidationReponseSerializer(serializers.Serializer):
    etudiant = serializers.DictField()
    inscription = serializers.DictField()
