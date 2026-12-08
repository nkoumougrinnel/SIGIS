"""Feuilles de saisie : une composante (type) d'un EC pour une section (F10, F11).

Le périmètre de l'enseignant passe toujours par une affectation : EC + section (donc année)
+ intervention (RG-NOT-03). La classe saisit CC et SN, le groupe de TP saisit TP.
"""
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from scolarite.models import Affectation, LigneInscription, Section
from sigis.exceptions import Conflit
from structure.models import AnneeAcademique, Periode

from .models import Note

# RG-NOT-03 : composantes saisies selon l'intervention. La note unique (sport, stage…)
# n'a ni TP ni groupe : elle revient au titulaire de la classe.
TYPES_PAR_INTERVENTION = {
    Affectation.Intervention.CLASSE: {Note.Type.CC, Note.Type.SN, Note.Type.NOTE},
    Affectation.Intervention.TP: {Note.Type.TP},
}


def types_de_l_affectation(affectation):
    """Composantes que cette affectation saisit : celles de son intervention qui existent dans l'EC."""
    composantes = {c.type for c in affectation.ec.composantes.all()}
    return [t for t in Note.Type.values if t in TYPES_PAR_INTERVENTION[affectation.intervention] and t in composantes]


def verifier_type(affectation, type_):
    """403 si la composante n'est pas celle de l'intervention (T-AZ-04) ; 400 si elle n'existe pas dans l'EC."""
    if type_ not in Note.Type.values:
        raise ValidationError({"type": ["Type inconnu : CC, TP, SN, RATTRAPAGE ou NOTE."]})
    if type_ == Note.Type.RATTRAPAGE:
        # Session de rattrapage : lot 5 (F21, RG-NOT-07, T-AZ-11).
        raise ValidationError({"type": ["La saisie du rattrapage n'est pas encore disponible."]})
    if type_ not in TYPES_PAR_INTERVENTION[affectation.intervention]:
        raise PermissionDenied("Votre affectation ne vous permet pas de saisir cette composante (RG-NOT-03).")
    if type_ not in {c.type for c in affectation.ec.composantes.all()}:
        raise ValidationError({"type": ["Cet EC n'a pas cette composante."]})


def lignes_de_la_section(ec, section):
    """Lignes d'inscription des étudiants placés dans la section, pour cet EC et l'année de la section."""
    placement = Q(inscription__classe=section) if section.type == Section.Type.CLASSE else Q(inscription__groupe_tp=section)
    return (
        LigneInscription.objects.filter(placement, ec=ec, inscription__annee_id=section.annee_id)
        .select_related("inscription__etudiant__utilisateur")
        .order_by("inscription__etudiant__matricule")
    )


def periode_de_saisie(affectation):
    """Période de saisie de l'année de la section pour le semestre de l'EC (F18)."""
    return (
        Periode.objects.filter(
            annee_id=affectation.section.annee_id, type=Periode.Type.SAISIE, semestre=affectation.ec.ue.semestre
        )
        .order_by("-debut")
        .first()
    )


def periode_en_cours(periode):
    """Ouverte par la scolarité ET dans ses dates."""
    return bool(periode and periode.ouverte and periode.debut <= timezone.now() <= periode.fin)


def statut_des_notes(notes):
    """Statut d'une feuille : celui de ses notes (None si aucune note n'existe encore)."""
    statuts = {n.statut for n in notes}
    for statut in (Note.Statut.BROUILLON, Note.Statut.SOUMISE, Note.Statut.PUBLIEE):
        if statut in statuts:
            return statut
    return None


def verifier_annee_non_cloturee(annee):
    if annee.statut == AnneeAcademique.Statut.CLOTUREE:
        raise Conflit("L'année est clôturée : les notes sont figées.", code="annee_cloturee")


def verifier_saisie_possible(affectation):
    """409 si l'année est clôturée ou la période de saisie fermée (T-AZ-12)."""
    verifier_annee_non_cloturee(affectation.section.annee)
    if not periode_en_cours(periode_de_saisie(affectation)):
        raise Conflit("La période de saisie des notes est fermée.", code="periode_fermee")


def notes_de_la_feuille(lignes, type_):
    return {n.ligne_id: n for n in Note.objects.filter(ligne__in=lignes, type=type_)}


@transaction.atomic
def enregistrer_brouillon(affectation, type_, saisies, auteur):
    """PUT : enregistre en brouillon (RG-NOT-01, RG-NOT-04). ``saisies`` déjà validées."""
    verifier_saisie_possible(affectation)
    lignes = {l.id: l for l in lignes_de_la_section(affectation.ec, affectation.section)}
    etrangeres = [s["ligne"] for s in saisies if s["ligne"] not in lignes]
    if etrangeres:
        # T-AZ-03 : un étudiant hors de la section affectée.
        raise PermissionDenied("Certaines lignes n'appartiennent pas à la section de votre affectation.")
    existantes = notes_de_la_feuille(list(lignes.values()), type_)
    if any(n.statut != Note.Statut.BROUILLON for n in existantes.values()):
        # T-AZ-05 : une note soumise est verrouillée pour l'enseignant.
        raise Conflit("Ces notes ont déjà été soumises : vous ne pouvez plus les modifier.", code="notes_deja_soumises")
    for saisie in saisies:
        note = existantes.get(saisie["ligne"]) or Note(ligne=lignes[saisie["ligne"]], type=type_)
        note.absent = saisie.get("absent", False)
        note.valeur = None if note.absent else saisie.get("valeur")
        note.saisie_par = auteur
        note.save()


@transaction.atomic
def soumettre(affectation, type_):
    """Brouillon → Soumise pour toute la feuille ; 409 notes manquantes ou période fermée."""
    verifier_saisie_possible(affectation)
    lignes = list(lignes_de_la_section(affectation.ec, affectation.section))
    notes = notes_de_la_feuille(lignes, type_)
    if any(n.statut != Note.Statut.BROUILLON for n in notes.values()):
        raise Conflit("Ces notes ont déjà été soumises.", code="notes_deja_soumises")
    manquantes = [l for l in lignes if l.id not in notes or not notes[l.id].saisie]
    if not lignes or manquantes:
        raise Conflit(
            f"Notes manquantes : {len(manquantes)} étudiant(s) sans note ni absence.", code="notes_manquantes"
        )
    for note in notes.values():
        note.soumettre()
    return list(notes.values())


@transaction.atomic
def publier(ec, section, type_):
    """Soumise → Publiée pour une composante d'une section (F11) ; 409 composante non soumise."""
    lignes = list(lignes_de_la_section(ec, section))
    notes = list(Note.objects.select_for_update().filter(ligne__in=lignes, type=type_))
    if not notes or any(n.statut != Note.Statut.SOUMISE for n in notes):
        raise Conflit("Cette composante n'est pas soumise pour cette section.", code="composante_non_soumise")
    for note in notes:
        note.publier()
    return notes
