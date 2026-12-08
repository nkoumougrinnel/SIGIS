from django.db import transaction
from rest_framework import serializers

from .models import (
    DERNIER_SEMESTRE_TRONC_COMMUN,
    EC,
    NOTE_MAX,
    NOTE_MIN,
    PARAMETRES,
    UE,
    AnneeAcademique,
    Composante,
    Parametre,
    Periode,
    Specialite,
)


class AnneeSerializer(serializers.ModelSerializer):
    """GET/POST /annees/ (F17). Le statut ne change que par les actions (activer, clôturer)."""

    statut_libelle = serializers.CharField(source="get_statut_display", read_only=True)

    class Meta:
        model = AnneeAcademique
        fields = ["id", "libelle", "date_debut", "date_fin", "statut", "statut_libelle"]
        read_only_fields = ["id", "statut", "statut_libelle"]

    def validate(self, attrs):
        if attrs["date_debut"] >= attrs["date_fin"]:
            raise serializers.ValidationError({"date_fin": ["La date de fin doit suivre la date de début."]})
        return attrs


class SpecialiteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Specialite
        fields = ["id", "code", "nom"]


class ComposanteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Composante
        fields = ["type", "poids"]


def valider_composantes(composantes):
    """RG-NOT-02 : types distincts, total des poids 100, la note unique ne se combine pas."""
    types = [c["type"] for c in composantes]
    if not composantes:
        raise serializers.ValidationError("Au moins une composante est requise.")
    if len(set(types)) != len(types):
        raise serializers.ValidationError("Chaque type de composante ne peut apparaître qu'une fois.")
    if Composante.Type.NOTE in types and len(types) > 1:
        raise serializers.ValidationError("Une note unique (NOTE) ne se combine avec aucune autre composante.")
    if sum(c["poids"] for c in composantes) != 100:
        raise serializers.ValidationError("Le total des poids doit être égal à 100.", code="poids_invalides")
    return composantes


class ECSerializer(serializers.ModelSerializer):
    """EC et ses composantes (F03, RG-NOT-02). POST /ecs/ et PATCH /ecs/{id}/."""

    composantes = ComposanteSerializer(many=True)
    note_minimale = serializers.DecimalField(
        max_digits=4, decimal_places=2, min_value=NOTE_MIN, max_value=NOTE_MAX, required=False
    )

    class Meta:
        model = EC
        fields = ["id", "ue", "code", "intitule", "note_minimale", "heures_cm", "heures_td", "heures_tp", "composantes"]
        # Les contraintes d'unicité sont vérifiées dans validate() pour un message clair.
        validators = []

    def validate_composantes(self, valeur):
        return valider_composantes(valeur)

    def validate(self, attrs):
        ue = attrs.get("ue", getattr(self.instance, "ue", None))
        code = attrs.get("code", getattr(self.instance, "code", None))
        doublon = EC.objects.filter(ue=ue, code=code)
        if self.instance:
            doublon = doublon.exclude(pk=self.instance.pk)
        if doublon.exists():
            raise serializers.ValidationError({"code": ["Un EC porte déjà ce code dans cette UE."]})
        return attrs

    @transaction.atomic
    def create(self, donnees):
        composantes = donnees.pop("composantes")
        if "note_minimale" not in donnees:
            # RG-VAL-03 : 10 par défaut, valeur lue dans les paramètres.
            donnees["note_minimale"] = Parametre.valeur_de("note_minimale_ec")
        ec = EC.objects.create(**donnees)
        Composante.objects.bulk_create(Composante(ec=ec, **c) for c in composantes)
        return ec

    @transaction.atomic
    def update(self, ec, donnees):
        composantes = donnees.pop("composantes", None)
        for champ, valeur in donnees.items():
            setattr(ec, champ, valeur)
        ec.save()
        if composantes is not None:
            # Les poids sont remplacés en bloc : le total 100 vaut pour l'ensemble.
            ec.composantes.all().delete()
            Composante.objects.bulk_create(Composante(ec=ec, **c) for c in composantes)
        return ec


class ECDansUESerializer(serializers.ModelSerializer):
    composantes = ComposanteSerializer(many=True, read_only=True)

    class Meta:
        model = EC
        fields = ["id", "code", "intitule", "note_minimale", "heures_cm", "heures_td", "heures_tp", "composantes"]


class UESerializer(serializers.ModelSerializer):
    """Programme : UE avec ecs[] et composantes[] (docs/api.md, GET /ues/)."""

    specialite = serializers.SlugRelatedField(slug_field="code", queryset=Specialite.objects.all())
    niveau = serializers.IntegerField(read_only=True)
    valide_a = serializers.DecimalField(max_digits=4, decimal_places=2, min_value=NOTE_MIN, max_value=NOTE_MAX)
    ecs = ECDansUESerializer(many=True, read_only=True)

    class Meta:
        model = UE
        fields = ["id", "code", "semestre", "niveau", "specialite", "categorie", "credits", "valide_a", "ecs"]
        validators = []

    def validate(self, attrs):
        semestre = attrs.get("semestre", getattr(self.instance, "semestre", None))
        specialite = attrs.get("specialite", getattr(self.instance, "specialite", None))
        code = attrs.get("code", getattr(self.instance, "code", None))
        # Référentiel, partie 4 : tronc commun aux semestres 1 à 3, puis IR, RC ou RT.
        tronc_commun = semestre <= DERNIER_SEMESTRE_TRONC_COMMUN
        if tronc_commun != (specialite.code == Specialite.Code.TC):
            raise serializers.ValidationError(
                {"specialite": ["Tronc commun (TC) aux semestres 1 à 3, spécialité IR, RC ou RT à partir du semestre 4."]}
            )
        doublon = UE.objects.filter(code=code, specialite=specialite)
        if self.instance:
            doublon = doublon.exclude(pk=self.instance.pk)
        if doublon.exists():
            raise serializers.ValidationError({"code": ["Une UE porte déjà ce code dans cette spécialité."]})
        return attrs


class PeriodeSerializer(serializers.ModelSerializer):
    """Périodes de l'année (F18). L'année est l'année active si elle n'est pas précisée."""

    annee = serializers.PrimaryKeyRelatedField(queryset=AnneeAcademique.objects.all(), required=False)
    type_libelle = serializers.CharField(source="get_type_display", read_only=True)

    class Meta:
        model = Periode
        fields = ["id", "annee", "type", "type_libelle", "semestre", "debut", "fin", "ouverte"]
        read_only_fields = ["id", "type_libelle"]

    def validate(self, attrs):
        debut = attrs.get("debut", getattr(self.instance, "debut", None))
        fin = attrs.get("fin", getattr(self.instance, "fin", None))
        if debut and fin and debut >= fin:
            raise serializers.ValidationError({"fin": ["La fin doit suivre le début."]})
        return attrs


class ModificationPeriodeSerializer(PeriodeSerializer):
    """PATCH /periodes/{id}/ : ouvrir, fermer ou décaler (ouverte, debut, fin)."""

    class Meta(PeriodeSerializer.Meta):
        read_only_fields = ["id", "annee", "type", "type_libelle", "semestre"]


def _borner(nom, valeur, minimum=None, maximum=None):
    if minimum is not None and valeur < minimum:
        raise serializers.ValidationError({nom: [f"La valeur doit être au moins {minimum}."]})
    if maximum is not None and valeur > maximum:
        raise serializers.ValidationError({nom: [f"La valeur doit être au plus {maximum}."]})


class ParametresSerializer(serializers.Serializer):
    """PATCH /parametres/ : {cle: valeur, ...}, seules les clés connues sont acceptées."""

    def to_internal_value(self, data):
        if not isinstance(data, dict):
            raise serializers.ValidationError("Un objet {clé: valeur} est attendu.")
        inconnues = sorted(set(data) - set(PARAMETRES))
        if inconnues:
            raise serializers.ValidationError({cle: ["Paramètre inconnu."] for cle in inconnues})
        valeurs = {}
        for cle, brute in data.items():
            try:
                valeur = PARAMETRES[cle]["type"](brute)
            except (TypeError, ValueError):
                raise serializers.ValidationError({cle: ["Valeur invalide pour ce paramètre."]})
            if cle in ("note_eliminatoire", "note_minimale_ec"):
                _borner(cle, valeur, NOTE_MIN, NOTE_MAX)
            elif isinstance(valeur, int):
                _borner(cle, valeur, 1)
            elif not valeur:
                raise serializers.ValidationError({cle: ["Ce paramètre ne peut pas être vide."]})
            elif cle == "matricule_lettre" and not (len(valeur) == 1 and "A" <= valeur <= "Z"):
                # Référentiel, partie 6 : une lettre majuscule.
                raise serializers.ValidationError({cle: ["Une seule lettre majuscule est attendue."]})
            valeurs[cle] = str(valeur)
        return valeurs

    def validate(self, attrs):
        credits_annee = int(attrs.get("credits_annee", Parametre.valeur_de("credits_annee")))
        credits_passage = int(attrs.get("credits_passage", Parametre.valeur_de("credits_passage")))
        if credits_passage > credits_annee:
            raise serializers.ValidationError(
                {"credits_passage": ["Le minimum pour passer ne peut dépasser les crédits de l'année."]}
            )
        return attrs
