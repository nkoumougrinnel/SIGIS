"""Vues transverses de l'API."""
from django.http import JsonResponse
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers
from rest_framework.exceptions import NotFound
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response


@extend_schema(
    summary="Vérifier que le serveur répond (démo)",
    responses=inline_serializer("Sante", {"statut": serializers.CharField()}),
)
@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def sante(request):
    """GET /api/v1/sante/ — Public. docs/api.md : 200 {"statut": "ok"}."""
    return Response({"statut": "ok"})


@extend_schema(exclude=True)
@api_view(["GET", "POST", "PUT", "PATCH", "DELETE"])
@authentication_classes([])
@permission_classes([AllowAny])
def route_introuvable(request, *args, **kwargs):
    """Toute route /api/ inconnue : 404 au format commun, et non la page HTML de Django."""
    raise NotFound("Cette adresse ne correspond à aucune ressource de l'API.")


def erreur_serveur(request):
    """handler500 : même hors DRF, l'API répond en JSON au format commun."""
    return JsonResponse(
        {"code": "erreur_serveur", "detail": "Une erreur inattendue s'est produite. Réessayez plus tard.", "erreurs": {}},
        status=500,
    )
