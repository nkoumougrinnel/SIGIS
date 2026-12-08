"""Clôture de l'année (F22). Contrat : docs/api.md."""
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiTypes, extend_schema, inline_serializer
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from comptes.permissions import EstScolarite
from structure.models import AnneeAcademique

from . import cloture


class ApercuClotureView(APIView):
    """GET /annees/{id}/cloture/apercu/ — Scolarité · F22 · RG-VAL-07."""

    permission_classes = [EstScolarite]

    @extend_schema(responses={200: OpenApiTypes.OBJECT})
    def get(self, request, pk):
        return Response(cloture.apercu(get_object_or_404(AnneeAcademique, pk=pk)))


class CloturerView(APIView):
    """POST /annees/{id}/cloturer/ — Scolarité · F22 · RG-VAL-09, T-CAL-10, T-CAL-11.

    400 confirmation incorrecte ; 409 rattrapage non terminé ou notes non publiées.
    """

    permission_classes = [EstScolarite]

    @extend_schema(
        request=inline_serializer("ConfirmationCloture", {"confirmation": serializers.CharField()}),
        responses={200: OpenApiTypes.OBJECT},
    )
    def post(self, request, pk):
        annee = get_object_or_404(AnneeAcademique, pk=pk)
        return Response(cloture.cloturer(annee, request.data.get("confirmation")))
