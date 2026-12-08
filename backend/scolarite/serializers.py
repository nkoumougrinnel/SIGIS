from rest_framework import serializers

from comptes.models import Role, Utilisateur
from structure.models import EC, Composante, Specialite

from .models import Affectation, Etudiant, Inscription, Section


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



# --- Étudiants (F20, F24) ----------------------------------------------------


def inscription_courante(etudiant):
    """Inscription de l'année active, sinon la plus récente."""
    inscriptions = list(etudiant.inscriptions.all())
    for inscription in inscriptions:
        if inscription.annee.statut == "ACTIVE":
            return inscription
    return inscriptions[0] if inscriptions else None


class InscriptionResumeSerializer(serializers.ModelSerializer):
    annee = serializers.CharField(source="annee.libelle")
    specialite = serializers.CharField(source="specialite.code")
    classe = serializers.CharField(source="classe.nom", default=None)
    groupe_tp = serializers.CharField(source="groupe_tp.nom", default=None)
    nb_ecs = serializers.SerializerMethodField()
    nb_ecs_en_dette = serializers.SerializerMethodField()

    class Meta:
        model = Inscription
        fields = ["id", "annee", "niveau", "specialite", "classe", "groupe_tp", "statut", "decision", "nb_ecs", "nb_ecs_en_dette"]

    def get_nb_ecs(self, inscription) -> int:
        return len(inscription.lignes.all())

    def get_nb_ecs_en_dette(self, inscription) -> int:
        return sum(1 for ligne in inscription.lignes.all() if ligne.en_dette)


class EtudiantListeSerializer(serializers.ModelSerializer):
    """GET /etudiants/ (F24)."""

    nom = serializers.CharField(source="utilisateur.nom")
    prenoms = serializers.CharField(source="utilisateur.prenoms")
    nom_complet = serializers.CharField(source="utilisateur.nom_complet")
    email = serializers.EmailField(source="utilisateur.email")
    inscription = serializers.SerializerMethodField()

    class Meta:
        model = Etudiant
        fields = ["id", "matricule", "nom", "prenoms", "nom_complet", "email", "inscription"]

    def get_inscription(self, etudiant) -> dict | None:
        inscription = inscription_courante(etudiant)
        return InscriptionResumeSerializer(inscription).data if inscription else None


class EtudiantDetailSerializer(EtudiantListeSerializer):
    """GET /etudiants/{id}/ : identité, pièces, inscriptions, notes, décisions, historique (F24).

    Les notes s'ajoutent au lot 4 avec le calcul des résultats.
    """

    telephone = serializers.CharField(source="utilisateur.telephone")
    actif = serializers.BooleanField(source="utilisateur.actif")
    pieces = serializers.SerializerMethodField()
    inscriptions = InscriptionResumeSerializer(many=True)
    historique = serializers.SerializerMethodField()

    class Meta(EtudiantListeSerializer.Meta):
        fields = [
            *EtudiantListeSerializer.Meta.fields,
            "telephone",
            "date_naissance",
            "actif",
            "pieces",
            "inscriptions",
            "historique",
        ]

    def get_pieces(self, etudiant) -> list[dict]:
        candidature = getattr(etudiant, "candidature", None)
        if candidature is None:
            return []
        return [{"id": p.id, "type": p.type, "avis": p.avis, "motif": p.motif} for p in candidature.pieces.all()]

    def get_historique(self, etudiant) -> list[dict]:
        """RG-INS-04 : chaque création ou modification d'inscription, la plus récente d'abord."""
        versions = Inscription.history.filter(etudiant_id=etudiant.id).select_related("history_user").order_by("-history_date")
        return [
            {
                "le": v.history_date,
                "inscription": v.id,
                "action": {"+": "création", "~": "modification", "-": "suppression"}[v.history_type],
                "statut": v.statut,
                "niveau": v.niveau,
                "par": v.history_user.nom_complet if v.history_user else None,
            }
            for v in versions
        ]
