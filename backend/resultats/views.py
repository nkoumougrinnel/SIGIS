"""Résultats, relevé, attestation (F13, F14, F23) et clôture de l'année (F22). Contrat : docs/api.md."""
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiParameter, OpenApiTypes, extend_schema, inline_serializer
from rest_framework import serializers
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from comptes.permissions import EstEtudiant, EstScolarite
from scolarite.models import Etudiant, Inscription
from scolarite.serializers import inscription_courante
from sigis.exceptions import Conflit
from structure.models import AnneeAcademique

from . import cloture, pdf, services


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


# --- Résultats et documents (F13, F14, F23) ----------------------------------

PARAMETRES_RESULTATS = [
    OpenApiParameter("annee", OpenApiTypes.INT, description="Par défaut : l'inscription courante"),
    OpenApiParameter("semestre", OpenApiTypes.INT, description="Par défaut : dernier semestre du niveau ayant une note publiée"),
]


def _inscription(etudiant, request):
    annee = request.query_params.get("annee")
    if annee:
        inscription = etudiant.inscriptions.filter(annee_id=annee).first() if annee.isdigit() else None
    else:
        inscription = inscription_courante(etudiant)
    if inscription is None:
        raise NotFound("Aucune inscription pour cette année.")
    return inscription


def _semestre(inscription, request):
    valeur = request.query_params.get("semestre")
    if not valeur:
        return services.semestre_par_defaut(inscription)
    if not valeur.isdigit() or not 1 <= int(valeur) <= 6:
        raise ValidationError({"semestre": ["Semestre de 1 à 6 attendu."]})
    return int(valeur)


def _resultats(etudiant, request):
    inscription = _inscription(etudiant, request)
    return services.resultats_publies(inscription, _semestre(inscription, request))


def _moi(request):
    """Périmètre de l'étudiant : sa propre fiche, jamais un identifiant passé en paramètre (T-AZ-02)."""
    etudiant = Etudiant.objects.select_related("utilisateur").filter(utilisateur=request.user).first()
    if etudiant is None:
        raise NotFound("Aucune fiche étudiant.")
    return etudiant


class MesResultatsView(APIView):
    """GET /etudiants/moi/resultats/ — Étudiant · F14 · RG-VAL-01 à 08, T-AZ-06 : notes publiées seulement."""

    permission_classes = [EstEtudiant]

    @extend_schema(parameters=PARAMETRES_RESULTATS, responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        return Response(_resultats(_moi(request), request))


class ResultatsEtudiantView(APIView):
    """GET /etudiants/{id}/resultats/ — Scolarité · F13 : même format."""

    permission_classes = [EstScolarite]

    @extend_schema(parameters=PARAMETRES_RESULTATS, responses={200: OpenApiTypes.OBJECT})
    def get(self, request, pk):
        return Response(_resultats(get_object_or_404(Etudiant, pk=pk), request))


def _pdf(contenu, nom):
    reponse = HttpResponse(contenu, content_type="application/pdf")
    reponse["Content-Disposition"] = f'inline; filename="{nom}"'
    return reponse


class MonReleveView(APIView):
    """GET /etudiants/moi/releve/?semestre= — Étudiant · F14 · RG-REL-01 à 03, T-AZ-02.

    404 aucune note publiée pour ce semestre. Généré à la demande, jamais stocké.
    """

    permission_classes = [EstEtudiant]

    @extend_schema(
        parameters=PARAMETRES_RESULTATS, responses={(200, "application/pdf"): OpenApiTypes.BINARY}
    )
    def get(self, request):
        etudiant = _moi(request)
        inscription = _inscription(etudiant, request)
        resultats = services.resultats_publies(inscription, _semestre(inscription, request))
        if not resultats["ues"]:
            raise NotFound("Aucune note publiée pour ce semestre.")
        contenu = pdf.releve(etudiant, inscription, resultats)
        return _pdf(contenu, f"releve-{etudiant.matricule}-S{resultats['semestre']}.pdf")


class MonAttestationView(APIView):
    """GET /etudiants/moi/attestation/ — Étudiant · F23. 409 inscription non validée."""

    permission_classes = [EstEtudiant]

    @extend_schema(responses={(200, "application/pdf"): OpenApiTypes.BINARY})
    def get(self, request):
        etudiant = _moi(request)
        inscription = inscription_courante(etudiant)
        if inscription is None or inscription.statut != Inscription.Statut.VALIDEE:
            raise Conflit("Votre inscription n'est pas encore validée par la scolarité.", code="inscription_non_validee")
        return _pdf(pdf.attestation(etudiant, inscription), f"attestation-{etudiant.matricule}-{inscription.annee.libelle}.pdf")
