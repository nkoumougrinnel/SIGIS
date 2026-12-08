"""Feuilles de saisie : une composante (type) d'un EC pour une section (F10, F11).

Le périmètre de l'enseignant passe toujours par une affectation : EC + section (donc année)
+ intervention (RG-NOT-03). La classe saisit CC et SN, le groupe de TP saisit TP.
"""
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from scolarite.models import Affectation, LigneInscription, Section
from sigis.exceptions import Conflit, DonneesInvalides
from structure.models import AnneeAcademique, Periode

from .models import Note

# RG-NOT-03 : composantes saisies selon l'intervention. La note unique (sport, stage…)
# n'a ni TP ni groupe : elle revient au titulaire de la classe.
TYPES_PAR_INTERVENTION = {
    # RG-NOT-07 : l'enseignant de la classe saisit aussi la note de rattrapage.
    Affectation.Intervention.CLASSE: {Note.Type.CC, Note.Type.SN, Note.Type.NOTE, Note.Type.RATTRAPAGE},
    Affectation.Intervention.TP: {Note.Type.TP},
}


def composantes_saisissables(ec):
    """Types saisissables pour un EC : ses composantes, plus le rattrapage s'il a une SN à remplacer (RG-NOT-07)."""
    types = {c.type for c in ec.composantes.all()}
    if Note.Type.SN in types:
        types.add(Note.Type.RATTRAPAGE)
    return types


def types_de_l_affectation(affectation, avec_rattrapage=False):
    """Composantes que cette affectation saisit : celles de son intervention qui existent dans l'EC."""
    composantes = composantes_saisissables(affectation.ec)
    if not avec_rattrapage:
        composantes.discard(Note.Type.RATTRAPAGE)
    return [t for t in Note.Type.values if t in TYPES_PAR_INTERVENTION[affectation.intervention] and t in composantes]


def verifier_type(affectation, type_):
    """403 si la composante n'est pas celle de l'intervention (T-AZ-04) ; 400 si elle n'existe pas dans l'EC."""
    if type_ not in Note.Type.values:
        raise ValidationError({"type": ["Type inconnu : CC, TP, SN, RATTRAPAGE ou NOTE."]})
    if type_ not in TYPES_PAR_INTERVENTION[affectation.intervention]:
        raise PermissionDenied("Votre affectation ne vous permet pas de saisir cette composante (RG-NOT-03).")
    if type_ not in composantes_saisissables(affectation.ec):
        # Le rattrapage remplace la SN : un EC sans SN (note unique) n'en a pas.
        raise ValidationError({"type": ["Cet EC n'a pas cette composante."]})


def lignes_de_la_section(ec, section):
    """Lignes d'inscription des étudiants placés dans la section, pour cet EC et l'année de la section."""
    placement = Q(inscription__classe=section) if section.type == Section.Type.CLASSE else Q(inscription__groupe_tp=section)
    return (
        LigneInscription.objects.filter(placement, ec=ec, inscription__annee_id=section.annee_id)
        .select_related("inscription__etudiant__utilisateur")
        .order_by("inscription__etudiant__matricule")
    )


def periode_de_saisie(affectation, type_=None):
    """Période de l'année de la section pour le semestre de l'EC (F18) : RATTRAPAGE pour la note
    de rattrapage (RG-NOT-07), SAISIE pour les autres composantes."""
    type_periode = Periode.Type.RATTRAPAGE if type_ == Note.Type.RATTRAPAGE else Periode.Type.SAISIE
    return (
        Periode.objects.filter(
            annee_id=affectation.section.annee_id, type=type_periode, semestre=affectation.ec.ue.semestre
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


def verifier_saisie_possible(affectation, type_):
    """409 si l'année est clôturée (T-AZ-13) ou la période de saisie ou de rattrapage fermée (T-AZ-12)."""
    verifier_annee_non_cloturee(affectation.section.annee)
    if not periode_en_cours(periode_de_saisie(affectation, type_)):
        if type_ == Note.Type.RATTRAPAGE:
            raise Conflit("La période de rattrapage est fermée.", code="periode_fermee")
        raise Conflit("La période de saisie des notes est fermée.", code="periode_fermee")


def lignes_eligibles_au_rattrapage(lignes):
    """RG-VAL-06 : lignes dont l'UE n'est pas validée et l'EC sous sa note minimale.

    Jugé sur les notes publiées hors rattrapage, pour que la liste ne change pas
    quand les notes de rattrapage arrivent.
    """
    from resultats.services import resultats_semestre

    eligibles = []
    cache = {}
    for ligne in lignes:
        cle = (ligne.inscription_id, ligne.ec.ue.semestre)
        if cle not in cache:
            resultats = resultats_semestre(ligne.inscription, ligne.ec.ue.semestre, avant_rattrapage=True)
            cache[cle] = set(resultats["rattrapage"]["ecs"]) if resultats["rattrapage"] else set()
        if ligne.ec.code in cache[cle]:
            eligibles.append(ligne)
    return eligibles


def lignes_de_la_feuille(affectation, type_):
    """Lignes d'une feuille : toute la section, ou les seuls éligibles pour le rattrapage (RG-NOT-07)."""
    lignes = list(lignes_de_la_section(affectation.ec, affectation.section))
    if type_ == Note.Type.RATTRAPAGE:
        return lignes_eligibles_au_rattrapage(lignes)
    return lignes


def notes_de_la_feuille(lignes, type_):
    return {n.ligne_id: n for n in Note.objects.filter(ligne__in=lignes, type=type_)}


@transaction.atomic
def enregistrer_brouillon(affectation, type_, saisies, auteur):
    """PUT : enregistre en brouillon (RG-NOT-01, RG-NOT-04). ``saisies`` déjà validées."""
    verifier_saisie_possible(affectation, type_)
    section = {l.id for l in lignes_de_la_section(affectation.ec, affectation.section)}
    etrangeres = [s["ligne"] for s in saisies if s["ligne"] not in section]
    if etrangeres:
        # T-AZ-03 : un étudiant hors de la section affectée.
        raise PermissionDenied("Certaines lignes n'appartiennent pas à la section de votre affectation.")
    lignes = {l.id: l for l in lignes_de_la_feuille(affectation, type_)}
    non_eligibles = [i for i, s in enumerate(saisies) if s["ligne"] not in lignes]
    if non_eligibles:
        # T-AZ-11 : rattrapage seulement pour les EC éligibles (RG-VAL-06).
        raise DonneesInvalides(
            {f"notes[{i}].ligne": ["Cet étudiant n'est pas éligible au rattrapage pour cet EC."] for i in non_eligibles},
            detail="Note de rattrapage refusée : EC non éligible.",
            code="ec_non_eligible",
        )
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
    verifier_saisie_possible(affectation, type_)
    lignes = lignes_de_la_feuille(affectation, type_)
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
    verifier_annee_non_cloturee(section.annee)
    lignes = list(lignes_de_la_section(ec, section))
    notes = list(Note.objects.select_for_update().filter(ligne__in=lignes, type=type_))
    if not notes or any(n.statut != Note.Statut.SOUMISE for n in notes):
        raise Conflit("Cette composante n'est pas soumise pour cette section.", code="composante_non_soumise")
    for note in notes:
        note.publier()
    return notes
