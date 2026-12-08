"""Sections et affectations (F04, F05). Contrat : docs/api.md."""
import django_filters
from django.db import IntegrityError, transaction
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.response import Response

from comptes.permissions import EstAdmin, EstScolarite
from sigis.exceptions import Conflit

from .models import Affectation, Section
from .serializers import AffectationLectureSerializer, AffectationSerializer, SectionSerializer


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
