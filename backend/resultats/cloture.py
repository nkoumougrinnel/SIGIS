"""Clôture de l'année (F22) : décisions figées, ResultatUE, inscriptions N+1 avec dettes.

Règles : RG-VAL-07 (décision selon les crédits), RG-VAL-08 (dette, pas de passage en N+2
avec une dette du niveau N), RG-VAL-09 (clôture après le rattrapage), RG-INS-02 (inscription
proposée = programme du niveau et de la spécialité + EC en dette).
"""
from dataclasses import dataclass, field

from django.db import transaction
from django.utils import timezone

from notes.models import Note
from scolarite.models import Inscription, LigneInscription
from sigis.exceptions import Conflit
from structure.models import AnneeAcademique, Parametre, Periode

from . import calcul
from .models import ResultatUE
from .services import resultats_semestre

NIVEAU_MAX = 3


@dataclass
class BilanEtudiant:
    inscription: Inscription
    credits: int
    decision: str
    niveau_suivant: int | None  # None : cycle terminé
    passage_refuse: bool
    dettes: list = field(default_factory=list)  # EC (objets) à reprendre en dette
    resultats_ue: list = field(default_factory=list)  # (ue, moyenne, validee, credits_acquis)


def _moyenne_ligne(ligne):
    """Moyenne d'un EC repris en dette, sur ses notes publiées (rattrapage compris)."""
    notes = {
        n.type: calcul.NoteComposante(n.valeur, n.absent)
        for n in ligne.notes.filter(statut=Note.Statut.PUBLIEE)
    }
    return calcul.moyenne_ec(notes, {c.type: c.poids for c in ligne.ec.composantes.all()})


def bilan_inscription(inscription, credits_annee, credits_passage):
    """Décision et suite d'une inscription (fonction de lecture, n'écrit rien)."""
    niveau = inscription.niveau
    resultats_ue, nouvelles_dettes, credits = [], [], 0
    ecs_par_code = {l.ec.code: l.ec for l in inscription.lignes.select_related("ec__ue")}
    for semestre in (2 * niveau - 1, 2 * niveau):
        resultats = resultats_semestre(inscription, semestre)
        for ue in resultats["ues"]:
            ue_obj = next(ecs_par_code[ec["code"]].ue for ec in ue["ecs"])
            validee = bool(ue["validee"])
            resultats_ue.append((ue_obj, ue["moyenne"], validee, ue["credits_acquis"]))
            credits += ue["credits_acquis"]
            if not validee:
                # RG-VAL-08 : EC sous leur note minimale des UE non validées après rattrapage.
                # Un EC sans moyenne (notes manquantes) n'est pas acquis : il est repris aussi.
                for ec in ue["ecs"]:
                    if ec["moyenne"] is None or ec["moyenne"] < ec["note_minimale"]:
                        nouvelles_dettes.append(ecs_par_code[ec["code"]])
    # Dettes des années précédentes : soldées si l'EC atteint sa note minimale (RG-VAL-03).
    anciennes = [
        l.ec
        for l in inscription.lignes.filter(en_dette=True).select_related("ec").prefetch_related("ec__composantes")
        if (moyenne := _moyenne_ligne(l)) is None or moyenne < l.ec.note_minimale
    ]
    decision = calcul.decision_annuelle(credits, credits_annee, credits_passage)
    passe = decision in (calcul.ADMIS, calcul.ADMIS_AVEC_DETTE)
    # RG-VAL-08, T-CAL-11 : pas de passage en N+2 avec une dette du niveau N non soldée.
    passage_refuse = passe and bool(anciennes)
    if passe and not passage_refuse:
        niveau_suivant = niveau + 1 if niveau < NIVEAU_MAX else None
        dettes = anciennes + nouvelles_dettes
    else:
        # Redoublement ou passage refusé : le programme du niveau est repris en entier (RG-INS-02),
        # seules les dettes des niveaux antérieurs restent « en dette ».
        niveau_suivant = niveau
        dettes = anciennes
    if niveau_suivant is None:
        dettes = []
    return BilanEtudiant(inscription, credits, decision, niveau_suivant, passage_refuse, dettes, resultats_ue)


def bloquants(annee):
    """Ce qui empêche la clôture (409) : statut, notes non publiées, rattrapage en cours, année suivante."""
    raisons = []
    if annee.statut != AnneeAcademique.Statut.ACTIVE:
        raisons.append(("annee_non_active", "Seule l'année active peut être clôturée."))
    non_publiees = Note.objects.filter(ligne__inscription__annee=annee).exclude(statut=Note.Statut.PUBLIEE).count()
    if non_publiees:
        raisons.append(("notes_non_publiees", f"{non_publiees} note(s) ne sont pas encore publiées."))
    maintenant = timezone.now()
    if Periode.objects.filter(annee=annee, type=Periode.Type.RATTRAPAGE, ouverte=True, fin__gte=maintenant).exists():
        raisons.append(("rattrapage_non_termine", "La session de rattrapage n'est pas terminée."))
    suivante = annee.suivante()
    if suivante is None or suivante.statut == AnneeAcademique.Statut.CLOTUREE:
        raisons.append(("annee_suivante_absente", "Créez d'abord l'année suivante pour y proposer les inscriptions."))
    return raisons


def _inscriptions_jugees(annee):
    # Seules les inscriptions validées sont jugées (voir les questions du lot 5).
    return Inscription.objects.filter(annee=annee, statut=Inscription.Statut.VALIDEE).select_related(
        "etudiant__utilisateur", "specialite", "annee"
    )


def apercu(annee):
    """GET /annees/{id}/cloture/apercu/ : ce que la clôture va produire, sans rien écrire."""
    credits_annee = Parametre.valeur_de("credits_annee")
    credits_passage = Parametre.valeur_de("credits_passage")
    bilans = [bilan_inscription(i, credits_annee, credits_passage) for i in _inscriptions_jugees(annee)]
    suivante = annee.suivante()
    return {
        "annee": annee.libelle,
        "annee_suivante": suivante.libelle if suivante else None,
        "admis": sum(1 for b in bilans if b.decision == calcul.ADMIS),
        "admis_avec_dette": sum(1 for b in bilans if b.decision == calcul.ADMIS_AVEC_DETTE),
        "redoublants": sum(1 for b in bilans if b.decision == calcul.REDOUBLE),
        "passages_refuses": sum(1 for b in bilans if b.passage_refuse),
        "inscriptions_a_creer": sum(1 for b in bilans if b.niveau_suivant is not None),
        "inscriptions_non_validees": Inscription.objects.filter(annee=annee).exclude(statut=Inscription.Statut.VALIDEE).count(),
        "bloquants": [{"code": code, "detail": detail} for code, detail in bloquants(annee)],
        "etudiants": [
            {
                "matricule": b.inscription.etudiant.matricule,
                "nom_complet": b.inscription.etudiant.utilisateur.nom_complet,
                "niveau": b.inscription.niveau,
                "credits": b.credits,
                "decision": b.decision,
                "niveau_suivant": b.niveau_suivant,
                "passage_refuse": b.passage_refuse,
                "dettes": [ec.code for ec in b.dettes],
            }
            for b in bilans
        ],
    }


def cloturer(annee, confirmation):
    """POST /annees/{id}/cloturer/ (RG-VAL-09) : tout ou rien, dans une transaction."""
    from rest_framework.exceptions import ValidationError

    if (confirmation or "").strip() != annee.libelle:
        raise ValidationError({"confirmation": [f"Saisissez exactement « {annee.libelle} » pour confirmer."]})
    with transaction.atomic():
        annee = AnneeAcademique.objects.select_for_update().get(pk=annee.pk)
        raisons = bloquants(annee)
        if raisons:
            code, detail = raisons[0]
            raise Conflit(detail, code=code)
        suivante = annee.suivante()
        credits_annee = Parametre.valeur_de("credits_annee")
        credits_passage = Parametre.valeur_de("credits_passage")
        bilans = [bilan_inscription(i, credits_annee, credits_passage) for i in _inscriptions_jugees(annee)]
        creees = 0
        for b in bilans:
            ResultatUE.objects.bulk_create(
                ResultatUE(inscription=b.inscription, ue=ue, moyenne=moyenne, validee=validee, credits_acquis=acquis)
                for ue, moyenne, validee, acquis in b.resultats_ue
            )
            b.inscription.decision = b.decision
            b.inscription.save(update_fields=["decision"])
            if b.niveau_suivant is None or Inscription.objects.filter(etudiant=b.inscription.etudiant, annee=suivante).exists():
                continue
            nouvelle = Inscription.proposer(
                b.inscription.etudiant, suivante, niveau=b.niveau_suivant, specialite=b.inscription.specialite
            )
            for ec in b.dettes:
                LigneInscription.objects.update_or_create(inscription=nouvelle, ec=ec, defaults={"en_dette": True})
            creees += 1
        annee.cloturer()
    return {
        "annee": annee.libelle,
        "statut": annee.statut,
        "annee_suivante": suivante.libelle,
        "admis": sum(1 for b in bilans if b.decision == calcul.ADMIS),
        "admis_avec_dette": sum(1 for b in bilans if b.decision == calcul.ADMIS_AVEC_DETTE),
        "redoublants": sum(1 for b in bilans if b.decision == calcul.REDOUBLE),
        "passages_refuses": sum(1 for b in bilans if b.passage_refuse),
        "inscriptions_creees": creees,
    }
