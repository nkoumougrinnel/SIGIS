"""Authentification (F01) et comptes du personnel (F02). Contrat : docs/api.md."""
from django.db import transaction
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import filters, mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.generics import GenericAPIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from sigis.exceptions import Conflit

from .filters import CompteFilter
from .models import ROLES_PERSONNEL, Utilisateur
from .permissions import EstAdmin
from .serializers import (
    ChangementMotDePasseSerializer,
    CompteSerializer,
    ConnexionSerializer,
    ModificationCompteSerializer,
    MoiSerializer,
    MotDePasseProvisoireSerializer,
    UtilisateurConnecteSerializer,
)


class ConnexionView(GenericAPIView):
    """POST /auth/token/ — Public · F01. 200 access, refresh, utilisateur ; 401 identifiants invalides."""

    serializer_class = ConnexionSerializer
    permission_classes = [AllowAny]
    authentication_classes = []

    def get_authenticate_header(self, request):
        # Sans classe d'authentification, DRF changerait le 401 en 403 (docs/api.md : 401).
        return 'Bearer realm="api"'

    @extend_schema(
        responses=inline_serializer(
            "ReponseConnexion",
            {
                "access": serializers.CharField(),
                "refresh": serializers.CharField(),
                "utilisateur": UtilisateurConnecteSerializer(),
            },
        )
    )
    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(serializer.validated_data)


class MoiView(APIView):
    """GET /auth/moi/ — Tous · F01."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses=MoiSerializer)
    def get(self, request):
        return Response(MoiSerializer(request.user).data)


class MotDePasseView(GenericAPIView):
    """POST /auth/mot-de-passe/ — Tous · F01 · RG-ADM-08. 204 ; 400 actuel faux ou nouveau trop court."""

    serializer_class = ChangementMotDePasseSerializer
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={204: None})
    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        request.user.changer_mot_de_passe(serializer.validated_data["nouveau"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class CompteViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    """Comptes du personnel — Admin · F02.

    Périmètre : seuls les comptes du personnel (enseignants, scolarité, administrateurs) ;
    candidats et étudiants n'apparaissent pas ici.
    """

    permission_classes = [EstAdmin]
    serializer_class = CompteSerializer
    filterset_class = CompteFilter
    filter_backends = [*viewsets.GenericViewSet.filter_backends, filters.SearchFilter]
    search_fields = ["nom", "prenoms", "email"]
    http_method_names = ["get", "post", "patch"]

    def get_queryset(self):
        return Utilisateur.objects.filter(role__in=ROLES_PERSONNEL).order_by("nom", "prenoms", "id")

    def get_serializer_class(self):
        if self.action == "partial_update":
            return ModificationCompteSerializer
        return CompteSerializer

    @extend_schema(
        responses={
            201: inline_serializer(
                "CompteCree",
                {"compte": CompteSerializer(), "mot_de_passe_provisoire": serializers.CharField()},
            )
        }
    )
    def create(self, request, *args, **kwargs):
        """201 compte + mot_de_passe_provisoire (affiché une fois). RG-ADM-08."""
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            compte = serializer.save()
        return Response(
            {**CompteSerializer(compte).data, "mot_de_passe_provisoire": serializer.mot_de_passe_provisoire},
            status=status.HTTP_201_CREATED,
        )

    @extend_schema(responses=CompteSerializer)
    def partial_update(self, request, *args, **kwargs):
        compte = self.get_object()
        serializer = self.get_serializer(compte, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        donnees = serializer.validated_data
        # Garde-fou validé avec l'équipe (à ajouter au référentiel) : un administrateur ne
        # peut ni se désactiver ni changer son propre rôle, pour ne jamais perdre l'accès.
        if compte.pk == request.user.pk and (
            donnees.get("actif") is False or ("role" in donnees and donnees["role"] != compte.role)
        ):
            raise Conflit(
                "Vous ne pouvez pas modifier votre propre rôle ni désactiver votre compte.",
                code="propre_compte",
            )
        serializer.save()
        return Response(CompteSerializer(compte).data)

    @extend_schema(request=None, responses=MotDePasseProvisoireSerializer)
    @action(detail=True, methods=["post"], url_path="reinitialiser-mot-de-passe")
    def reinitialiser_mot_de_passe(self, request, pk=None):
        """200 mot_de_passe_provisoire · RG-ADM-08."""
        compte = self.get_object()
        provisoire = compte.definir_mot_de_passe_provisoire()
        return Response({"mot_de_passe_provisoire": provisoire})
