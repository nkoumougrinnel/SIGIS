"""Admission : vague et code d'accès, compte candidat, dossier, examen (F06, F07, F08, F19). Contrat : docs/api.md."""
import django_filters
from django.db import transaction
from django.db.models import Count, Q
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import filters, mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from comptes.models import Role
from comptes.permissions import EstCandidat, EstScolarite
from sigis.exceptions import Conflit
from structure.models import AnneeAcademique

from .models import Candidature, Piece, VagueAdmission
from .serializers import (
    AvisPieceSerializer,
    CandidatureDetailSerializer,
    CandidatureListeSerializer,
    CandidatureSerializer,
    CreationCompteCandidatSerializer,
    DepotPieceSerializer,
    ModificationCandidatureSerializer,
    MotifSerializer,
    PieceSerializer,
    VagueCodeSerializer,
    VaguePubliqueSerializer,
)

# --- Vague et code d'accès (F19) ------------------------------------------


class VaguePubliqueView(APIView):
    """GET /admission/vague/ — Public · F06 · RG-ADM-07 : annee, ouverte, fin (jamais le code)."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(responses=VaguePubliqueSerializer)
    def get(self, request):
        vague = VagueAdmission.en_cours()
        if vague is None:
            return Response({"annee": None, "ouverte": False, "fin": None})
        return Response(VaguePubliqueSerializer(vague).data)


def _vague_en_cours():
    vague = VagueAdmission.en_cours()
    if vague is None:
        raise NotFound("Aucune vague d'admission n'a été créée.")
    return vague


class VagueCodeView(APIView):
    """GET /admission/vague/code/ — Scolarité · F19.

    PATCH (hors contrat, voir le rapport du lot 3) : créer la vague ou régler sa période
    de validité et sa désactivation (F19 : « création, période de validité, désactivation »).
    """

    permission_classes = [EstScolarite]

    @extend_schema(responses=VagueCodeSerializer)
    def get(self, request):
        return Response(VagueCodeSerializer(_vague_en_cours()).data)

    @extend_schema(request=VagueCodeSerializer, responses=VagueCodeSerializer)
    def patch(self, request):
        vague = VagueAdmission.en_cours()
        serializer = VagueCodeSerializer(vague, data=request.data, partial=vague is not None)
        serializer.is_valid(raise_exception=True)
        if vague is None and "annee" not in serializer.validated_data:
            annee = AnneeAcademique.active()
            if annee is None:
                raise Conflit("Aucune année active : précisez l'année de la vague.", code="aucune_annee_active")
            serializer.validated_data["annee"] = annee
        vague = serializer.save()
        return Response(VagueCodeSerializer(vague).data)


class RegenererCodeView(APIView):
    """POST /admission/vague/code/regenerer/ — Scolarité · F19 · RG-ADM-07."""

    permission_classes = [EstScolarite]

    @extend_schema(request=None, responses=VagueCodeSerializer)
    def post(self, request):
        vague = _vague_en_cours()
        vague.regenerer_code()
        return Response(VagueCodeSerializer(vague).data)


class CreationCompteCandidatView(APIView):
    """POST /admission/comptes/ — Public · F06 · RG-ADM-07. 201 access, refresh."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(
        request=CreationCompteCandidatSerializer,
        responses={201: inline_serializer("JetonsCandidat", {"access": serializers.CharField(), "refresh": serializers.CharField()})},
    )
    def post(self, request):
        serializer = CreationCompteCandidatSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(serializer.save(), status=status.HTTP_201_CREATED)


# --- Dossier du candidat (F06) ---------------------------------------------


def _ma_candidature(request):
    """Périmètre : la candidature du candidat connecté, la plus récente."""
    candidature = (
        Candidature.objects.select_related("utilisateur", "vague__annee")
        .prefetch_related("pieces")
        .filter(utilisateur=request.user)
        .order_by("-id")
        .first()
    )
    if candidature is None:
        raise NotFound("Aucun dossier de candidature.")
    return candidature


class MaCandidatureView(APIView):
    """GET et PATCH /candidatures/moi/ — Candidat · F06."""

    permission_classes = [EstCandidat]

    @extend_schema(responses=CandidatureSerializer)
    def get(self, request):
        return Response(CandidatureSerializer(_ma_candidature(request)).data)

    @extend_schema(request=ModificationCandidatureSerializer, responses=CandidatureSerializer)
    def patch(self, request):
        candidature = _ma_candidature(request)
        candidature.verifier_modifiable()
        serializer = ModificationCandidatureSerializer(candidature, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            serializer.save()
        return Response(CandidatureSerializer(_ma_candidature(request)).data)


class MesPiecesView(APIView):
    """POST /candidatures/moi/pieces/ — Candidat · F06. 400 format ou taille ; 409 dossier verrouillé."""

    permission_classes = [EstCandidat]
    parser_classes = [MultiPartParser, FormParser]

    @extend_schema(request={"multipart/form-data": DepotPieceSerializer}, responses={201: PieceSerializer})
    def post(self, request):
        candidature = _ma_candidature(request)
        candidature.verifier_modifiable()
        serializer = DepotPieceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        donnees = serializer.validated_data
        if candidature.pieces.filter(type=donnees["type"]).exists():
            raise Conflit("Une pièce de ce type est déjà déposée : retirez-la d'abord.", code="piece_deja_deposee")
        piece = Piece.objects.create(
            candidature=candidature, type=donnees["type"], fichier=donnees["fichier"], nom_original=donnees["fichier"].name[:255]
        )
        return Response(PieceSerializer(piece).data, status=status.HTTP_201_CREATED)


class MaPieceView(APIView):
    """DELETE /candidatures/moi/pieces/{id}/ — Candidat · F06. 409 dossier verrouillé."""

    permission_classes = [EstCandidat]

    @extend_schema(responses={204: None})
    def delete(self, request, pk):
        candidature = _ma_candidature(request)
        piece = get_object_or_404(Piece, pk=pk, candidature=candidature)
        candidature.verifier_modifiable()
        piece.fichier.delete(save=False)
        piece.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class SoumettreView(APIView):
    """POST /candidatures/moi/soumettre/ — Candidat · F06 · RG-ADM-01. 409 pièce obligatoire manquante."""

    permission_classes = [EstCandidat]

    @extend_schema(request=None, responses=CandidatureSerializer)
    def post(self, request):
        candidature = _ma_candidature(request)
        candidature.soumettre()
        return Response(CandidatureSerializer(candidature).data)


class FichierPieceView(APIView):
    """GET /pieces/{id}/fichier/ — Candidat (ses pièces), Scolarité · F07 · T-AZ-07."""

    permission_classes = [EstCandidat | EstScolarite]

    @extend_schema(responses={(200, "application/octet-stream"): bytes})
    def get(self, request, pk):
        piece = get_object_or_404(Piece.objects.select_related("candidature"), pk=pk)
        # T-AZ-07 : 403 (et non 404) pour la pièce d'un autre candidat.
        if request.user.role != Role.SCOLARITE and piece.candidature.utilisateur_id != request.user.id:
            raise PermissionDenied("Cette pièce ne vous appartient pas.")
        try:
            fichier = piece.fichier.open("rb")
        except FileNotFoundError:
            raise NotFound("Le fichier de cette pièce est introuvable.")
        return FileResponse(fichier, filename=piece.nom_original or None)


# --- Examen par la scolarité (F07, F08) ------------------------------------


class CandidatureFilter(django_filters.FilterSet):
    class Meta:
        model = Candidature
        fields = ["statut", "vague"]


class CandidatureViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Dossiers d'admission — Scolarité · F07, F08."""

    permission_classes = [EstScolarite]
    lookup_value_regex = r"[0-9]+"
    filterset_class = CandidatureFilter
    filter_backends = [*viewsets.GenericViewSet.filter_backends, filters.SearchFilter]
    search_fields = ["utilisateur__nom", "utilisateur__prenoms", "utilisateur__email"]

    def get_queryset(self):
        queryset = Candidature.objects.select_related("utilisateur", "vague__annee", "etudiant")
        if self.action == "list":
            return queryset.annotate(
                nb_pieces=Count("pieces"), nb_conformes=Count("pieces", filter=Q(pieces__avis=Piece.Avis.CONFORME))
            ).order_by("-soumise_le", "-id")
        return queryset.prefetch_related("pieces")

    def get_serializer_class(self):
        if self.action == "list":
            return CandidatureListeSerializer
        return CandidatureDetailSerializer

    def _detail(self, candidature, code=status.HTTP_200_OK):
        candidature.refresh_from_db()
        return Response(CandidatureDetailSerializer(candidature).data, status=code)

    @extend_schema(request=None, responses=CandidatureDetailSerializer)
    @action(detail=True, methods=["post"])
    def examiner(self, request, pk=None):
        """Soumis → En examen ; 409 dossier non soumis."""
        candidature = self.get_object()
        candidature.examiner()
        return self._detail(candidature)

    @extend_schema(request=MotifSerializer, responses=CandidatureDetailSerializer)
    @action(detail=True, methods=["post"])
    def rejeter(self, request, pk=None):
        """En examen → Rejeté ; 400 motif manquant (RG-ADM-03)."""
        candidature = self.get_object()
        serializer = MotifSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        candidature.rejeter(serializer.validated_data["motif"])
        return self._detail(candidature)

    @extend_schema(request=MotifSerializer, responses=CandidatureDetailSerializer)
    @action(detail=True, methods=["post"], url_path="demander-complement")
    def demander_complement(self, request, pk=None):
        """En examen → Complément demandé ; motif obligatoire (RG-ADM-03)."""
        candidature = self.get_object()
        serializer = MotifSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        candidature.demander_complement(serializer.validated_data["motif"])
        return self._detail(candidature)

    @extend_schema(
        request=None,
        responses={
            201: inline_serializer(
                "ValidationDossier",
                {
                    "etudiant": inline_serializer(
                        "EtudiantCree",
                        {
                            "id": serializers.IntegerField(),
                            "matricule": serializers.CharField(),
                            "nom": serializers.CharField(),
                            "prenoms": serializers.CharField(),
                        },
                    ),
                    "inscription": inline_serializer(
                        "InscriptionProposee",
                        {"id": serializers.IntegerField(), "statut": serializers.CharField(), "niveau": serializers.IntegerField()},
                    ),
                },
            )
        },
    )
    @action(detail=True, methods=["post"])
    def valider(self, request, pk=None):
        """F08 · RG-ADM-04, RG-ADM-05 : 201 etudiant, matricule, inscription proposée."""
        candidature = self.get_object()
        etudiant, inscription = candidature.valider()
        utilisateur = etudiant.utilisateur
        return Response(
            {
                "etudiant": {
                    "id": etudiant.id,
                    "matricule": etudiant.matricule,
                    "nom": utilisateur.nom,
                    "prenoms": utilisateur.prenoms,
                },
                "inscription": {"id": inscription.id, "statut": inscription.statut, "niveau": inscription.niveau},
            },
            status=status.HTTP_201_CREATED,
        )

    @extend_schema(request=AvisPieceSerializer, responses=PieceSerializer)
    @action(detail=True, methods=["patch"], url_path=r"pieces/(?P<pid>[0-9]+)")
    def avis_piece(self, request, pk=None, pid=None):
        """PATCH /candidatures/{id}/pieces/{pid}/ : avis, motif si non conforme ; dossier en examen."""
        candidature = self.get_object()
        piece = get_object_or_404(Piece, pk=pid, candidature=candidature)
        if candidature.statut != Candidature.Statut.EN_EXAMEN:
            raise Conflit("Commencez l'examen du dossier avant de donner un avis.", code="statut_incompatible")
        serializer = AvisPieceSerializer(piece, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(PieceSerializer(piece).data)
