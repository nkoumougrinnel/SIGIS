"""Sections, affectations, étudiants, import et inscriptions (F04, F05, F09, F10, F20, F24). Contrat : docs/api.md."""
import django_filters
from django.db import IntegrityError, transaction
from django.db.models import Prefetch, Q
from drf_spectacular.utils import OpenApiParameter, OpenApiTypes, extend_schema
from rest_framework import filters, mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from comptes.permissions import EstAdmin, EstEnseignant, EstEtudiant, EstScolarite
from notes import services as notes_services
from notes.models import Note
from sigis.exceptions import Conflit, DonneesInvalides
from structure.models import AnneeAcademique

from . import importation
from .models import Affectation, Etudiant, Inscription, Section
from .serializers import (
    AffectationLectureSerializer,
    AffectationSerializer,
    EtudiantDetailSerializer,
    EtudiantListeSerializer,
    InscriptionDetailSerializer,
    InscriptionListeSerializer,
    PlacementSerializer,
    SectionSerializer,
    inscription_courante,
)


class SectionFilter(django_filters.FilterSet):
    specialite = django_filters.CharFilter(field_name="specialite__code")

    class Meta:
        model = Section
        fields = ["annee", "niveau", "type", "specialite"]


class SectionViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    """GET /sections/ (Scolarité, Admin), POST /sections/ (Scolarité) · F04."""

    queryset = Section.objects.select_related("annee", "specialite")
    serializer_class = SectionSerializer
    filterset_class = SectionFilter

    def get_permissions(self):
        if self.request.method == "POST":
            return [EstScolarite()]
        return [(EstScolarite | EstAdmin)()]


class AffectationFilter(django_filters.FilterSet):
    niveau = django_filters.NumberFilter(field_name="section__niveau")
    annee = django_filters.NumberFilter(field_name="section__annee")

    class Meta:
        model = Affectation
        fields = ["niveau", "annee", "ec", "enseignant", "section", "intervention"]


class AffectationViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    """GET, POST /affectations/ et DELETE /affectations/{id}/ — Admin · F05.

    GET /affectations/moi/ — Enseignant · F10 : ses affectations et l'avancement des saisies.
    """

    queryset = Affectation.objects.select_related(
        "enseignant", "ec__ue", "section__annee"
    ).prefetch_related("ec__composantes")
    lookup_value_regex = r"[0-9]+"
    filterset_class = AffectationFilter

    def get_permissions(self):
        if self.action == "moi":
            return [EstEnseignant()]
        return [EstAdmin()]

    @extend_schema(
        parameters=[
            OpenApiParameter("annee", OpenApiTypes.INT, description="Par défaut : l'année active"),
            OpenApiParameter("semestre", OpenApiTypes.INT),
        ],
        responses={200: OpenApiTypes.OBJECT},
    )
    @action(detail=False, methods=["get"], filter_backends=[], pagination_class=None)
    def moi(self, request):
        """Périmètre : les seules affectations de l'enseignant connecté (RG-NOT-03)."""
        affectations = self.get_queryset().filter(enseignant=request.user)
        annee = request.query_params.get("annee")
        if annee:
            affectations = affectations.filter(section__annee_id=annee)
        else:
            affectations = affectations.filter(section__annee__statut=AnneeAcademique.Statut.ACTIVE)
        semestre = request.query_params.get("semestre")
        if semestre:
            affectations = affectations.filter(ec__ue__semestre=semestre)
        return Response([avancement(a) for a in affectations])

    def get_serializer_class(self):
        if self.action == "create":
            return AffectationSerializer
        return AffectationLectureSerializer

    @extend_schema(request=AffectationSerializer, responses={201: AffectationLectureSerializer})
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        donnees = serializer.validated_data
        message = "Un titulaire existe déjà pour cet EC et cette section."
        if Affectation.objects.filter(ec=donnees["ec"], section=donnees["section"]).exists():
            raise Conflit(message, code="titulaire_existant")
        try:
            with transaction.atomic():
                affectation = serializer.save()
        except IntegrityError:
            # Deux créations simultanées : la contrainte d'unicité tranche.
            raise Conflit(message, code="titulaire_existant")
        return Response(AffectationLectureSerializer(affectation).data, status=status.HTTP_201_CREATED)

    def perform_destroy(self, affectation):
        lignes = notes_services.lignes_de_la_section(affectation.ec, affectation.section)
        types = notes_services.types_de_l_affectation(affectation, avec_rattrapage=True)
        if Note.objects.filter(ligne__in=lignes, type__in=types).exists():
            raise Conflit("Des notes ont déjà été saisies pour cette affectation.", code="notes_saisies")
        affectation.delete()


def avancement(affectation):
    """Une affectation et l'état de chaque composante qu'elle saisit (docs/api.md, GET /affectations/moi/)."""
    lignes = list(notes_services.lignes_de_la_section(affectation.ec, affectation.section))
    composantes = {}
    derniere = None
    for type_ in notes_services.types_de_l_affectation(affectation):
        notes = notes_services.notes_de_la_feuille(lignes, type_)
        composantes[type_] = {
            "statut": notes_services.statut_des_notes(notes.values()),
            "saisies": sum(1 for n in notes.values() if n.saisie),
        }
        for note in notes.values():
            derniere = max(filter(None, [derniere, note.modifiee_le]), default=None)
    if notes_services.Note.Type.RATTRAPAGE in notes_services.types_de_l_affectation(affectation, avec_rattrapage=True):
        # F21 : la feuille de rattrapage n'apparaît que si des étudiants y sont éligibles (RG-VAL-06).
        eligibles = notes_services.lignes_eligibles_au_rattrapage(lignes)
        if eligibles:
            notes = notes_services.notes_de_la_feuille(eligibles, "RATTRAPAGE")
            composantes["RATTRAPAGE"] = {
                "statut": notes_services.statut_des_notes(notes.values()),
                "saisies": sum(1 for n in notes.values() if n.saisie),
                "effectif": len(eligibles),
            }
    ec = affectation.ec
    return {
        "id": affectation.id,
        "ec": {"id": ec.id, "code": ec.code, "intitule": ec.intitule},
        "ue": ec.ue.code,
        "semestre": ec.ue.semestre,
        "section": affectation.section.libelle,
        "section_id": affectation.section_id,
        "intervention": affectation.intervention,
        "effectif": len(lignes),
        "composantes": composantes,
        "derniere_modification": derniere,
    }


class EtudiantFilter(django_filters.FilterSet):
    """?niveau= et ?section= portent sur l'inscription de l'année active."""

    niveau = django_filters.NumberFilter(method="filtrer_niveau")
    section = django_filters.NumberFilter(method="filtrer_section")

    class Meta:
        model = Etudiant
        fields = ["niveau", "section"]

    def filtrer_niveau(self, queryset, nom, valeur):
        return queryset.filter(inscriptions__annee__statut=AnneeAcademique.Statut.ACTIVE, inscriptions__niveau=valeur)

    def filtrer_section(self, queryset, nom, valeur):
        return queryset.filter(
            Q(inscriptions__classe=valeur) | Q(inscriptions__groupe_tp=valeur),
            inscriptions__annee__statut=AnneeAcademique.Statut.ACTIVE,
        )


class EtudiantViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """GET /etudiants/ et /etudiants/{id}/ (F24), POST /etudiants/import/ (F20) — Scolarité."""

    permission_classes = [EstScolarite]
    lookup_value_regex = r"[0-9]+"
    filterset_class = EtudiantFilter
    filter_backends = [*viewsets.GenericViewSet.filter_backends, filters.SearchFilter]
    search_fields = ["matricule", "utilisateur__nom", "utilisateur__prenoms", "utilisateur__email"]

    def get_queryset(self):
        inscriptions = Inscription.objects.select_related("annee", "specialite", "classe", "groupe_tp").prefetch_related(
            "lignes"
        )
        return (
            Etudiant.objects.select_related("utilisateur", "candidature")
            .prefetch_related(Prefetch("inscriptions", queryset=inscriptions), "candidature__pieces")
            .distinct()
        )

    def get_serializer_class(self):
        if self.action == "retrieve":
            return EtudiantDetailSerializer
        return EtudiantListeSerializer

    @extend_schema(
        request={"multipart/form-data": {"type": "object", "properties": {"fichier": {"type": "string", "format": "binary"}}}},
        parameters=[OpenApiParameter("apercu", OpenApiTypes.BOOL, description="true : tester sans rien écrire")],
        responses={200: OpenApiTypes.OBJECT, 201: OpenApiTypes.OBJECT},
    )
    @action(detail=False, methods=["post"], url_path="import", parser_classes=[MultiPartParser, FormParser])
    def importer(self, request):
        """F20 : 200 rapport ligne par ligne (?apercu=true), puis 201 à la confirmation ; 400 colonnes manquantes."""
        fichier = request.FILES.get("fichier")
        if fichier is None:
            raise ValidationError({"fichier": ["Joignez un fichier CSV."]})
        try:
            lignes = importation.lire_csv(fichier)
        except UnicodeDecodeError:
            raise ValidationError({"fichier": ["Le fichier doit être un CSV encodé en UTF-8."]})
        except importation.ColonnesManquantes as exc:
            message = "Colonnes manquantes : " + ", ".join(exc.manquantes) + "."
            raise DonneesInvalides({"fichier": [message]}, detail=message, code="colonnes_manquantes")
        if not lignes:
            raise ValidationError({"fichier": ["Le fichier ne contient aucune ligne."]})
        annee = AnneeAcademique.active()
        if annee is None:
            raise Conflit("Aucune année active : activez l'année avant d'importer.", code="aucune_annee_active")
        rapport = importation.analyser(lignes)
        apercu = request.query_params.get("apercu", "").lower() in ("1", "true", "oui")
        nb_erreurs = sum(1 for entree in rapport if entree["erreurs"])
        if not apercu:
            if nb_erreurs:
                raise DonneesInvalides(
                    {f"ligne_{e['ligne']}": e["erreurs"] for e in rapport if e["erreurs"]},
                    detail="Import refusé : corrigez les lignes en erreur (rien n'a été enregistré).",
                    code="import_invalide",
                )
            importation.importer(rapport, annee)
        corps = {
            "apercu": apercu,
            "annee": annee.libelle,
            "lignes": [
                {
                    "ligne": e["ligne"],
                    "matricule": e["matricule"],
                    "nom_complet": e["nom_complet"],
                    "valide": not e["erreurs"],
                    "erreurs": e["erreurs"],
                    **({"mot_de_passe_provisoire": e["mot_de_passe_provisoire"]} if "mot_de_passe_provisoire" in e else {}),
                }
                for e in rapport
            ],
            "valides": len(rapport) - nb_erreurs,
            "en_erreur": nb_erreurs,
        }
        return Response(corps, status=status.HTTP_200_OK if apercu else status.HTTP_201_CREATED)


# --- Inscriptions (F04, F09) -------------------------------------------------


def _mon_inscription(request):
    """Périmètre : l'inscription courante de l'étudiant connecté (année active, sinon la plus récente)."""
    etudiant = Etudiant.objects.filter(utilisateur=request.user).first()
    inscription = inscription_courante(etudiant) if etudiant else None
    if inscription is None:
        raise NotFound("Aucune inscription.")
    return inscription


class MonInscriptionView(APIView):
    """GET /inscriptions/moi/courante/ — Étudiant · F09 · RG-INS-02."""

    permission_classes = [EstEtudiant]

    @extend_schema(responses=InscriptionDetailSerializer)
    def get(self, request):
        return Response(InscriptionDetailSerializer(_mon_inscription(request)).data)


class ConfirmerMonInscriptionView(APIView):
    """POST /inscriptions/moi/courante/confirmer/ — Étudiant · F09 · RG-INS-03. 409 période fermée."""

    permission_classes = [EstEtudiant]

    @extend_schema(request=None, responses=InscriptionDetailSerializer)
    def post(self, request):
        inscription = _mon_inscription(request)
        inscription.confirmer()
        return Response(InscriptionDetailSerializer(inscription).data)


class InscriptionFilter(django_filters.FilterSet):
    class Meta:
        model = Inscription
        fields = ["annee", "statut", "niveau", "specialite", "classe", "groupe_tp"]


class InscriptionViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """GET /inscriptions/, PATCH /inscriptions/{id}/ (placement), POST /inscriptions/{id}/valider/ — Scolarité."""

    permission_classes = [EstScolarite]
    lookup_value_regex = r"[0-9]+"
    filterset_class = InscriptionFilter
    filter_backends = [*viewsets.GenericViewSet.filter_backends, filters.SearchFilter]
    search_fields = ["etudiant__matricule", "etudiant__utilisateur__nom", "etudiant__utilisateur__prenoms"]
    queryset = Inscription.objects.select_related(
        "etudiant__utilisateur", "annee", "specialite", "classe", "groupe_tp"
    ).order_by("etudiant__matricule", "id")

    def get_serializer_class(self):
        if self.action == "list":
            return InscriptionListeSerializer
        return InscriptionDetailSerializer

    @extend_schema(request=PlacementSerializer, responses=InscriptionDetailSerializer)
    def partial_update(self, request, pk=None):
        """Placer : spécialité, classe, groupe de TP (F04, RG-INS-03, RG-INS-04)."""
        inscription = self.get_object()
        serializer = PlacementSerializer(data=request.data, context={"inscription": inscription})
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            inscription.placer(**serializer.validated_data)
        return Response(InscriptionDetailSerializer(inscription).data)

    @extend_schema(request=None, responses=InscriptionDetailSerializer)
    @action(detail=True, methods=["post"])
    def valider(self, request, pk=None):
        """Confirmée → Validée ; 409 non confirmée."""
        inscription = self.get_object()
        inscription.valider()
        return Response(InscriptionDetailSerializer(inscription).data)
