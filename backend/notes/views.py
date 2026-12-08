"""Saisie, soumission, publication et correction des notes (F10, F11, F12). Contrat : docs/api.md."""
from collections import defaultdict

from django.db import transaction
from django.db.models import Max
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiParameter, OpenApiTypes, extend_schema
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from comptes.permissions import EstEnseignant, EstScolarite
from scolarite.models import Affectation, Section
from sigis.exceptions import DonneesInvalides
from structure.models import EC

from . import services
from .models import Note
from .serializers import (
    CorrectionNoteSerializer,
    CorrectionSerializer,
    NoteSerializer,
    PublicationSerializer,
    SaisieFeuilleSerializer,
    TypeSerializer,
)


def _mon_affectation(request, pk):
    """Périmètre de l'enseignant (RG-NOT-03) : 403 pour l'affectation d'un autre enseignant."""
    affectation = get_object_or_404(
        Affectation.objects.select_related("ec__ue", "section__annee", "enseignant").prefetch_related("ec__composantes"),
        pk=pk,
    )
    if affectation.enseignant_id != request.user.id:
        raise PermissionDenied("Cette affectation n'est pas la vôtre.")
    return affectation


def _nombre(valeur):
    return None if valeur is None else float(valeur)


def feuille(affectation, type_):
    """Contenu de la feuille de saisie : période, pondération, lignes (docs/api.md)."""
    lignes = services.lignes_de_la_feuille(affectation, type_)
    notes = services.notes_de_la_feuille(lignes, type_)
    periode = services.periode_de_saisie(affectation, type_)
    ec = affectation.ec
    return {
        "affectation": affectation.id,
        "type": type_,
        "ec": {"id": ec.id, "code": ec.code, "intitule": ec.intitule, "ue": ec.ue.code},
        "section": affectation.section.libelle,
        "periode": {
            "ouverte": services.periode_en_cours(periode),
            "debut": periode.debut if periode else None,
            "fin": periode.fin if periode else None,
        },
        "ponderation": {c.type: c.poids for c in ec.composantes.all()},
        "note_minimale": _nombre(ec.note_minimale),
        "statut": services.statut_des_notes(notes.values()),
        "effectif": len(lignes),
        "saisies": sum(1 for n in notes.values() if n.saisie),
        "lignes": [
            {
                "ligne": ligne.id,
                "matricule": ligne.inscription.etudiant.matricule,
                "nom": ligne.inscription.etudiant.utilisateur.nom_complet,
                "valeur": _nombre(notes[ligne.id].valeur) if ligne.id in notes else None,
                "absent": notes[ligne.id].absent if ligne.id in notes else False,
                "statut": notes[ligne.id].statut if ligne.id in notes else None,
            }
            for ligne in lignes
        ],
    }


class FeuilleNotesView(APIView):
    """GET et PUT /affectations/{id}/notes/ — Enseignant · F10 · RG-NOT-01, 03, 04, T-AZ-03, 04, 12."""

    permission_classes = [EstEnseignant]

    @extend_schema(
        parameters=[OpenApiParameter("type", OpenApiTypes.STR, enum=Note.Type.values, required=True)],
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request, pk):
        affectation = _mon_affectation(request, pk)
        type_ = request.query_params.get("type", "").upper()
        services.verifier_type(affectation, type_)
        return Response(feuille(affectation, type_))

    @extend_schema(request=SaisieFeuilleSerializer, responses={200: OpenApiTypes.OBJECT})
    def put(self, request, pk):
        affectation = _mon_affectation(request, pk)
        type_ = str(request.data.get("type", "")).upper()
        services.verifier_type(affectation, type_)
        serializer = SaisieFeuilleSerializer(data=request.data)
        if not serializer.is_valid():
            raise DonneesInvalides(serializer.errors, detail="Certaines notes sont invalides.", code="notes_invalides")
        services.enregistrer_brouillon(affectation, type_, serializer.validated_data["notes"], request.user)
        return Response(feuille(affectation, type_))


class SoumettreNotesView(APIView):
    """POST /affectations/{id}/notes/soumettre/ — Enseignant · F11 · RG-NOT-04, T-AZ-05."""

    permission_classes = [EstEnseignant]

    @extend_schema(request=TypeSerializer, responses={200: OpenApiTypes.OBJECT})
    def post(self, request, pk):
        affectation = _mon_affectation(request, pk)
        type_ = str(request.data.get("type", "")).upper()
        services.verifier_type(affectation, type_)
        services.soumettre(affectation, type_)
        return Response(feuille(affectation, type_))


def composantes_a_publier(filtres=None):
    """Composantes soumises en attente de publication, groupées par EC, section et type (F11)."""
    filtres = filtres or {}
    lignes = (
        Note.objects.filter(statut=Note.Statut.SOUMISE)
        .values("ligne__ec_id", "type", "ligne__inscription__classe_id", "ligne__inscription__groupe_tp_id")
        .annotate(soumise_le=Max("soumise_le"))
    )
    groupes = defaultdict(lambda: {"soumise_le": None})
    for ligne in lignes:
        section_id = ligne["ligne__inscription__groupe_tp_id" if ligne["type"] == Note.Type.TP else "ligne__inscription__classe_id"]
        if section_id is None:
            continue
        groupe = groupes[(ligne["ligne__ec_id"], section_id, ligne["type"])]
        groupe["soumise_le"] = max(filter(None, [groupe["soumise_le"], ligne["soumise_le"]]), default=None)
    ecs = EC.objects.select_related("ue").in_bulk({cle[0] for cle in groupes})
    sections = Section.objects.in_bulk({cle[1] for cle in groupes})
    affectations = {
        (a.ec_id, a.section_id): a
        for a in Affectation.objects.select_related("enseignant").filter(
            ec_id__in=ecs.keys(), section_id__in=sections.keys()
        )
    }
    resultat = []
    for (ec_id, section_id, type_), groupe in groupes.items():
        ec, section = ecs[ec_id], sections[section_id]
        if (
            (filtres.get("niveau") and str(section.niveau) != filtres["niveau"])
            or (filtres.get("ec") and str(ec_id) != filtres["ec"])
            or (filtres.get("section") and str(section_id) != filtres["section"])
        ):
            continue
        affectation = affectations.get((ec_id, section_id))
        resultat.append(
            {
                "ec": {"id": ec.id, "code": ec.code, "intitule": ec.intitule, "ue": ec.ue.code},
                "section": {"id": section.id, "libelle": section.libelle},
                "type": type_,
                "soumise_le": groupe["soumise_le"],
                "enseignant": affectation.enseignant.nom_complet if affectation else None,
            }
        )
    resultat.sort(key=lambda r: (r["soumise_le"] is None, r["soumise_le"]))
    return resultat


class NotesAPublierView(APIView):
    """GET /notes/a-publier/ — Scolarité · F11 : ec, section, type, soumise_le, enseignant."""

    permission_classes = [EstScolarite]

    @extend_schema(
        parameters=[
            OpenApiParameter("niveau", OpenApiTypes.INT),
            OpenApiParameter("ec", OpenApiTypes.INT),
            OpenApiParameter("section", OpenApiTypes.INT),
        ],
        responses={200: OpenApiTypes.OBJECT},
    )
    def get(self, request):
        return Response(composantes_a_publier({cle: request.query_params.get(cle) for cle in ("niveau", "ec", "section")}))


class PublierView(APIView):
    """POST /notes/publier/ — Scolarité · F11 : 409 composante non soumise."""

    permission_classes = [EstScolarite]

    @extend_schema(request=PublicationSerializer, responses={200: OpenApiTypes.OBJECT})
    def post(self, request):
        serializer = PublicationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data
        notes = services.publier(d["ec"], d["section"], d["type"])
        return Response(
            {"ec": d["ec"].id, "section": d["section"].id, "type": d["type"], "statut": Note.Statut.PUBLIEE, "publiees": len(notes)}
        )


def _note(pk):
    return get_object_or_404(
        Note.objects.select_related("ligne__ec", "ligne__inscription__etudiant", "ligne__inscription__annee"), pk=pk
    )


class CorrigerNoteView(APIView):
    """POST /notes/{id}/corriger/ — Scolarité · F12 · RG-NOT-06, T-AZ-13."""

    permission_classes = [EstScolarite]

    @extend_schema(request=CorrectionSerializer, responses={200: OpenApiTypes.OBJECT})
    def post(self, request, pk):
        note = _note(pk)
        serializer = CorrectionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        d = serializer.validated_data
        services.verifier_annee_non_cloturee(note.ligne.inscription.annee)
        with transaction.atomic():
            correction = note.corriger(d.get("valeur"), d["absent"], d["motif"], request.user)
        return Response({"note": NoteSerializer(note).data, "correction": CorrectionNoteSerializer(correction).data})


class HistoriqueNoteView(APIView):
    """GET /notes/{id}/historique/ — Scolarité · F12."""

    permission_classes = [EstScolarite]

    @extend_schema(responses=CorrectionNoteSerializer(many=True))
    def get(self, request, pk):
        note = _note(pk)
        corrections = note.corrections.select_related("auteur")
        return Response(CorrectionNoteSerializer(corrections, many=True).data)

