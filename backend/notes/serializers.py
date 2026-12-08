from rest_framework import serializers

from scolarite.models import Section
from structure.models import EC

from .models import NOTE_MAX, NOTE_MIN, CorrectionNote, Note

MESSAGE_BORNES = "La note doit être comprise entre 0 et 20."
MESSAGE_DECIMALES = "La note a deux décimales au plus."


def champ_valeur(**kwargs):
    """RG-NOT-01 : 0 à 20, deux décimales au plus (T-CAL-09)."""
    return serializers.DecimalField(
        max_digits=4,
        decimal_places=2,
        min_value=NOTE_MIN,
        max_value=NOTE_MAX,
        allow_null=True,
        error_messages={
            "min_value": MESSAGE_BORNES,
            "max_value": MESSAGE_BORNES,
            "max_digits": MESSAGE_BORNES,
            "max_whole_digits": MESSAGE_BORNES,
            "max_decimal_places": MESSAGE_DECIMALES,
            "invalid": "Une note est un nombre.",
        },
        **kwargs,
    )


class SaisieNoteSerializer(serializers.Serializer):
    ligne = serializers.IntegerField()
    valeur = champ_valeur(required=False)
    absent = serializers.BooleanField(required=False, default=False)


class SaisieFeuilleSerializer(serializers.Serializer):
    """PUT /affectations/{id}/notes/ : type, notes[{ligne, valeur, absent}]."""

    type = serializers.CharField()
    notes = SaisieNoteSerializer(many=True)


class TypeSerializer(serializers.Serializer):
    type = serializers.CharField()


class PublicationSerializer(serializers.Serializer):
    """POST /notes/publier/ : ec, section, type."""

    ec = serializers.PrimaryKeyRelatedField(queryset=EC.objects.select_related("ue"))
    section = serializers.PrimaryKeyRelatedField(queryset=Section.objects.select_related("annee"))
    type = serializers.ChoiceField(choices=[Note.Type.CC, Note.Type.TP, Note.Type.SN, Note.Type.NOTE])

    def validate(self, attrs):
        # Le TP se publie par groupe de TP, les autres composantes par classe (RG-NOT-03).
        attendu = Section.Type.GROUPE_TP if attrs["type"] == Note.Type.TP else Section.Type.CLASSE
        if attrs["section"].type != attendu:
            raise serializers.ValidationError(
                {"section": ["Le TP se publie par groupe de TP, les autres composantes par classe."]}
            )
        return attrs


class CorrectionSerializer(serializers.Serializer):
    """POST /notes/{id}/corriger/ : valeur, absent, motif (obligatoire)."""

    valeur = champ_valeur(required=False)
    absent = serializers.BooleanField(required=False, default=False)
    motif = serializers.CharField()

    def validate(self, attrs):
        if not attrs["absent"] and attrs.get("valeur") is None:
            raise serializers.ValidationError({"valeur": ["Donnez une note ou indiquez une absence."]})
        return attrs


class NoteSerializer(serializers.ModelSerializer):
    matricule = serializers.CharField(source="ligne.inscription.etudiant.matricule", read_only=True)
    ec = serializers.CharField(source="ligne.ec.code", read_only=True)

    class Meta:
        model = Note
        fields = ["id", "matricule", "ec", "type", "valeur", "absent", "statut", "publiee_le", "modifiee_le"]


class CorrectionNoteSerializer(serializers.ModelSerializer):
    auteur = serializers.CharField(source="auteur.nom_complet")

    class Meta:
        model = CorrectionNote
        fields = [
            "id",
            "ancienne_valeur",
            "ancien_absent",
            "nouvelle_valeur",
            "nouvel_absent",
            "motif",
            "auteur",
            "le",
        ]
