from rest_framework import serializers

from comptes.models import Role, Utilisateur
from structure.models import EC, Composante, Specialite

from .models import Affectation, Section


class SectionSerializer(serializers.ModelSerializer):
    """GET/POST /sections/ (F04)."""

    specialite = serializers.SlugRelatedField(slug_field="code", queryset=Specialite.objects.all())
    libelle = serializers.CharField(read_only=True)

    class Meta:
        model = Section
        fields = ["id", "annee", "niveau", "specialite", "type", "nom", "libelle"]
        validators = []

    def validate(self, attrs):
        if Section.objects.filter(
            annee=attrs["annee"],
            niveau=attrs["niveau"],
            specialite=attrs["specialite"],
            type=attrs["type"],
            nom=attrs["nom"],
        ).exists():
            raise serializers.ValidationError({"nom": ["Cette section existe déjà pour cette année et ce niveau."]})
        return attrs


class AffectationSerializer(serializers.ModelSerializer):
    """POST /affectations/ : enseignant, ec, section, intervention (F05, RG-NOT-03)."""

    enseignant = serializers.PrimaryKeyRelatedField(queryset=Utilisateur.objects.filter(role=Role.ENSEIGNANT))
    ec = serializers.PrimaryKeyRelatedField(queryset=EC.objects.select_related("ue"))
    section = serializers.PrimaryKeyRelatedField(queryset=Section.objects.select_related("annee"))

    class Meta:
        model = Affectation
        fields = ["id", "enseignant", "ec", "section", "intervention"]
        # L'unicité (EC, section) renvoie 409, pas 400 : elle est vérifiée dans la vue.
        validators = []

    def validate(self, attrs):
        ec, section, intervention = attrs["ec"], attrs["section"], attrs["intervention"]
        erreurs = {}
        # Référentiel, partie 4 : l'intervention « Classe » porte sur une classe, « TP » sur un groupe de TP.
        type_attendu = Section.Type.CLASSE if intervention == Affectation.Intervention.CLASSE else Section.Type.GROUPE_TP
        if section.type != type_attendu:
            erreurs["section"] = [
                "Une intervention « Classe » porte sur une classe, une intervention « TP » sur un groupe de TP."
            ]
        elif ec.ue.niveau != section.niveau:
            erreurs["section"] = ["La section n'est pas du niveau de l'EC."]
        # RG-NOT-02 : pas de TP = pas de composante TP, donc pas d'encadrant de TP.
        if intervention == Affectation.Intervention.TP and not ec.composantes.filter(type=Composante.Type.TP).exists():
            erreurs["intervention"] = ["Cet EC n'a pas de composante TP."]
        if erreurs:
            raise serializers.ValidationError(erreurs)
        return attrs

    def to_representation(self, affectation):
        return AffectationLectureSerializer(affectation).data


class AffectationLectureSerializer(serializers.ModelSerializer):
    """GET /affectations/ : enseignant, ec, ue, section, intervention."""

    enseignant = serializers.SerializerMethodField()
    ec = serializers.SerializerMethodField()
    ue = serializers.CharField(source="ec.ue.code")
    section = serializers.SerializerMethodField()
    annee = serializers.CharField(source="section.annee.libelle")

    class Meta:
        model = Affectation
        fields = ["id", "enseignant", "ec", "ue", "section", "intervention", "annee"]

    def get_enseignant(self, affectation) -> dict:
        return {"id": affectation.enseignant_id, "nom_complet": affectation.enseignant.nom_complet}

    def get_ec(self, affectation) -> dict:
        ec = affectation.ec
        return {
            "id": ec.id,
            "code": ec.code,
            "intitule": ec.intitule,
            "composantes": [{"type": c.type, "poids": c.poids} for c in ec.composantes.all()],
        }

    def get_section(self, affectation) -> dict:
        section = affectation.section
        return {"id": section.id, "libelle": section.libelle, "type": section.type, "niveau": section.niveau}

