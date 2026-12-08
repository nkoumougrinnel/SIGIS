"""Année, structure et paramètres (F03, F17, F18). Contrat : docs/api.md."""
import django_filters
from django.db import transaction
from django.db.models import Prefetch
from drf_spectacular.utils import OpenApiTypes, extend_schema
from rest_framework import filters, mixins, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from comptes.permissions import EstAdmin, EstScolarite
from sigis.exceptions import Conflit

from .models import EC, UE, AnneeAcademique, Parametre, Periode, Specialite
from .serializers import (
    AnneeSerializer,
    ECSerializer,
    ModificationPeriodeSerializer,
    ParametresSerializer,
    PeriodeSerializer,
    SpecialiteSerializer,
    UESerializer,
)


class LectureTousEcritureAdmin:
    """GET pour tout utilisateur connecté, écriture réservée à l'administrateur."""

    def get_permissions(self):
        if self.request.method in ("GET", "HEAD", "OPTIONS"):
            return [IsAuthenticated()]
        return [EstAdmin()]


class AnneeViewSet(LectureTousEcritureAdmin, mixins.ListModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    """GET /annees/ (Tous), POST /annees/ (Admin), POST /annees/{id}/activer/ (Admin) · F17."""

    queryset = AnneeAcademique.objects.all()
    serializer_class = AnneeSerializer
    filterset_fields = ["statut"]

    @extend_schema(request=None, responses=AnneeSerializer)
    @action(detail=True, methods=["post"])
    def activer(self, request, pk=None):
        """Préparation → Active ; 409 si une autre année est active."""
        annee = self.get_object()
        annee.activer()
        return Response(AnneeSerializer(annee).data)


class SpecialiteViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """GET /specialites/ — Tous · F03."""

    queryset = Specialite.objects.all()
    serializer_class = SpecialiteSerializer
    permission_classes = [IsAuthenticated]


class UEFilter(django_filters.FilterSet):
    specialite = django_filters.CharFilter(field_name="specialite__code")

    class Meta:
        model = UE
        fields = ["semestre", "specialite", "categorie"]


class UEViewSet(
    LectureTousEcritureAdmin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """Programme : GET /ues/ (Tous), POST /ues/ et PATCH /ues/{id}/ (Admin) · F03."""

    serializer_class = UESerializer
    filterset_class = UEFilter
    filter_backends = [*viewsets.GenericViewSet.filter_backends, filters.SearchFilter]
    search_fields = ["code", "ecs__code", "ecs__intitule"]
    http_method_names = ["get", "post", "patch"]

    def get_queryset(self):
        return (
            UE.objects.select_related("specialite")
            .prefetch_related(Prefetch("ecs", queryset=EC.objects.prefetch_related("composantes").order_by("code")))
            .distinct()
        )


class ECViewSet(mixins.CreateModelMixin, mixins.UpdateModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """POST /ecs/ et PATCH /ecs/{id}/ — Admin · F03 · RG-NOT-02."""

    queryset = EC.objects.select_related("ue").prefetch_related("composantes")
    serializer_class = ECSerializer
    permission_classes = [EstAdmin]
    http_method_names = ["get", "post", "patch"]


def _parametres():
    return {p.cle: p.valeur for p in Parametre.objects.all()}


class ParametresView(APIView):
    """GET et PATCH /parametres/ — Admin · F03. Réponse : {cle: valeur}."""

    permission_classes = [EstAdmin]

    @extend_schema(responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        return Response(_parametres())

    @extend_schema(request=OpenApiTypes.OBJECT, responses={200: OpenApiTypes.OBJECT})
    def patch(self, request):
        serializer = ParametresSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            for cle, valeur in serializer.validated_data.items():
                Parametre.objects.update_or_create(cle=cle, defaults={"valeur": valeur})
        return Response(_parametres())


class PeriodeViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    """GET /periodes/ (Tous), POST et PATCH (Scolarité) · F18.

    Sans ?annee=, la liste porte sur l'année active.
    """

    serializer_class = PeriodeSerializer
    filterset_fields = ["annee", "type", "semestre", "ouverte"]
    http_method_names = ["get", "post", "patch"]

    def get_permissions(self):
        if self.request.method in ("GET", "HEAD", "OPTIONS"):
            return [IsAuthenticated()]
        return [EstScolarite()]

    def get_queryset(self):
        queryset = Periode.objects.select_related("annee")
        if self.action == "list" and not self.request.query_params.get("annee"):
            queryset = queryset.filter(annee__statut=AnneeAcademique.Statut.ACTIVE)
        return queryset

    def get_serializer_class(self):
        if self.action == "partial_update":
            return ModificationPeriodeSerializer
        return PeriodeSerializer

    def perform_create(self, serializer):
        annee = serializer.validated_data.get("annee") or AnneeAcademique.active()
        if annee is None:
            raise Conflit("Aucune année active : précisez l'année de la période.", code="aucune_annee_active")
        serializer.save(annee=annee)
