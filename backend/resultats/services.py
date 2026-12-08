"""Lecture des notes et appel des fonctions pures de calcul.py (F13).

Seules les notes publiées comptent pour l'étudiant (RG-NOT-05, RG-REL-01) ; la scolarité
peut demander un aperçu avec toutes les notes saisies (``publiees_seulement=False``).
"""
from collections import defaultdict

from django.utils import timezone

from notes.models import Note
from structure.models import Parametre, Periode

from . import calcul


def _nombre(valeur):
    return None if valeur is None else float(valeur)


def resultats_semestre(inscription, semestre, publiees_seulement=True, avant_rattrapage=False):
    """Résultats d'un semestre pour une inscription : EC, UE, moyenne, crédits, rattrapage.

    Forme alignée sur docs/api.md, GET /etudiants/moi/resultats/.
    ``avant_rattrapage`` : ignore les notes de rattrapage, pour juger l'éligibilité (RG-VAL-06).
    Seules les lignes du semestre comptent ; les EC en dette d'un niveau antérieur restent
    rattachés au semestre de leur UE.
    """
    note_eliminatoire = Parametre.valeur_de("note_eliminatoire")
    lignes = list(
        inscription.lignes.filter(ec__ue__semestre=semestre)
        .select_related("ec__ue")
        .prefetch_related("ec__composantes")
        .order_by("ec__ue__code", "ec__code")
    )
    notes = Note.objects.filter(ligne__in=lignes)
    if publiees_seulement:
        notes = notes.filter(statut=Note.Statut.PUBLIEE)
    if avant_rattrapage:
        notes = notes.exclude(type=Note.Type.RATTRAPAGE)
    notes_par_ligne = defaultdict(dict)
    for note in notes:
        notes_par_ligne[note.ligne_id][note.type] = note

    par_ue = defaultdict(list)
    for ligne in lignes:
        par_ue[ligne.ec.ue].append(ligne)

    ues = []
    for ue, lignes_ue in par_ue.items():
        entrees, details_ec = [], []
        for ligne in lignes_ue:
            ec = ligne.ec
            poids = {c.type: c.poids for c in ec.composantes.all()}
            notes_ec = notes_par_ligne.get(ligne.id, {})
            moyenne = calcul.moyenne_ec(
                {t: calcul.NoteComposante(n.valeur, n.absent) for t, n in notes_ec.items()}, poids
            )
            entrees.append(calcul.EntreeEC(ec.code, moyenne, ec.note_minimale))
            details_ec.append(
                {
                    "code": ec.code,
                    "intitule": ec.intitule,
                    "note_minimale": _nombre(ec.note_minimale),
                    "en_dette": ligne.en_dette,
                    "notes": {
                        t: {"id": n.id, "valeur": _nombre(n.valeur), "absent": n.absent} for t, n in notes_ec.items()
                    },
                    "moyenne": _nombre(moyenne),
                }
            )
        resultat = calcul.resultat_ue(entrees, ue.valide_a, note_eliminatoire, ue.credits)
        for detail, calcule in zip(details_ec, resultat.ecs):
            detail["rattrapage"] = calcule.rattrapage
        ues.append(
            {
                "code": ue.code,
                "credits": ue.credits,
                "valide_a": _nombre(ue.valide_a),
                "complete": resultat.complete,
                "moyenne": _nombre(resultat.moyenne),
                "validee": resultat.validee,
                "credits_acquis": resultat.credits_acquis,
                "ecs": details_ec,
                "_resultat": resultat,
            }
        )

    moyenne = calcul.moyenne_ponderee(
        (ue["_resultat"].moyenne, ue["credits"]) for ue in ues
    )
    ecs_rattrapage = [code for ue in ues for code in ue.pop("_resultat").ecs_rattrapage]
    periode = (
        Periode.objects.filter(annee_id=inscription.annee_id, type=Periode.Type.RATTRAPAGE, semestre=semestre)
        .order_by("-debut")
        .first()
    )
    return {
        "semestre": semestre,
        "annee": inscription.annee.libelle,
        "moyenne": _nombre(moyenne),
        "credits": {"acquis": sum(ue["credits_acquis"] for ue in ues), "total": sum(ue["credits"] for ue in ues)},
        "ues": ues,
        "rattrapage": {
            "debut": timezone.localtime(periode.debut).date() if periode else None,
            "fin": timezone.localtime(periode.fin).date() if periode else None,
            "ecs": ecs_rattrapage,
        }
        if ecs_rattrapage
        else None,
        "decision": inscription.decision,
    }
