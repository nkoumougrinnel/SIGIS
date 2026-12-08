"""Sections, affectations, étudiants et import (F04, F05, F20, F24). Contrat : docs/api.md."""
import django_filters
from django.db import IntegrityError, transaction
from django.db.models import Prefetch, Q
from drf_spectacular.utils import OpenApiParameter, OpenApiTypes, extend_schema
from rest_framework import filters, mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response

from comptes.permissions import EstAdmin, EstScolarite
from sigis.exceptions import Conflit, DonneesInvalides
from structure.models import AnneeAcademique

from . import importation
from .models import Affectation, Etudiant, Inscription, Section
from .serializers import (
    AffectationLectureSerializer,
    AffectationSerializer,
    EtudiantDetailSerializer,
    EtudiantListeSerializer,
    SectionSerializer,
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

    GET /affectations/moi/ (Enseignant, avancement des saisies) arrive au lot 4 avec les notes.
    """

    queryset = Affectation.objects.select_related(
        "enseignant", "ec__ue", "section__annee"
    ).prefetch_related("ec__composantes")
    permission_classes = [EstAdmin]
    filterset_class = AffectationFilter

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
        # Lot 4 (notes) : 409 « des notes ont déjà été saisies » (docs/api.md, DELETE /affectations/{id}/).
        affectation.delete()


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
