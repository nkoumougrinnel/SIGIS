"""Calcul des résultats : fonctions pures (CLAUDE.md, « Calculs »), docs/uml/05-calcul-resultats.md.

- Aucune requête SQL ici : l'appelant lit les notes, les poids, les seuils (EC, UE,
  Parametre) et les passe en arguments.
- Tout est en ``Decimal`` ; chaque moyenne est arrondie à deux décimales (ROUND_HALF_UP)
  avant d'être comparée à un seuil (référentiel, partie 6 : « Comparaison au seuil »).
"""
from dataclasses import dataclass, field
from decimal import ROUND_HALF_UP, Decimal

CENTIEME = Decimal("0.01")
CENT = Decimal("100")


def arrondir(valeur):
    """Arrondi à deux décimales, ROUND_HALF_UP (T-CAL-12 : 9,996 → 10,00)."""
    if valeur is None:
        return None
    return Decimal(valeur).quantize(CENTIEME, rounding=ROUND_HALF_UP)


@dataclass(frozen=True)
class NoteComposante:
    """Note d'une composante : valeur (None si non saisie) ou absence (ABS compte 0, RG-NOT-01)."""

    valeur: Decimal | None = None
    absent: bool = False

    @property
    def saisie(self):
        return self.absent or self.valeur is not None

    @property
    def points(self):
        return Decimal("0") if self.absent else Decimal(self.valeur)


def moyenne_ec(notes, poids):
    """Moyenne d'un EC = somme des notes de composantes × leurs poids (RG-VAL-01).

    ``notes`` : {type: NoteComposante}, types CC, TP, SN, NOTE et éventuellement RATTRAPAGE.
    ``poids`` : {type: poids en %} des composantes de l'EC (total 100, RG-NOT-02).
    La note de RATTRAPAGE remplace celle de SN, sans plafond (RG-NOT-07, RG-VAL-06).
    Renvoie None tant qu'une composante n'a pas de note.
    """
    notes = dict(notes)
    rattrapage = notes.pop("RATTRAPAGE", None)
    if rattrapage is not None and rattrapage.saisie and "SN" in poids:
        notes["SN"] = rattrapage
    total = Decimal("0")
    for type_, poids_type in poids.items():
        note = notes.get(type_)
        if note is None or not note.saisie:
            return None
        total += note.points * Decimal(poids_type) / CENT
    return arrondir(total)


@dataclass(frozen=True)
class EntreeEC:
    """Ce qu'il faut savoir d'un EC pour juger son UE."""

    code: str
    moyenne: Decimal | None
    note_minimale: Decimal


@dataclass
class ResultatECCalcule:
    code: str
    moyenne: Decimal | None
    valide: bool | None
    rattrapage: bool


@dataclass
class ResultatUECalcule:
    moyenne: Decimal | None
    complete: bool
    validee: bool | None
    credits_acquis: int
    ecs: list = field(default_factory=list)

    @property
    def ecs_rattrapage(self):
        return [ec.code for ec in self.ecs if ec.rattrapage]


def resultat_ue(ecs, valide_a, note_eliminatoire, credits):
    """Juge une UE (RG-VAL-02, 03, 04, 06).

    - Moyenne de l'UE = moyenne simple de ses EC (RG-VAL-02), arrondie.
    - EC validé si sa moyenne atteint sa note minimale (RG-VAL-03).
    - UE validée si sa moyenne atteint « validée à » et qu'aucun EC n'est sous la note
      éliminatoire : les EC se compensent (RG-VAL-04) ; ses crédits sont alors acquis.
    - UE non validée : rattrapage pour ses seuls EC sous leur note minimale (RG-VAL-06).
    Tant qu'un EC n'a pas de moyenne, l'UE est incomplète : rien n'est décidé.
    """
    valide_a, note_eliminatoire = Decimal(valide_a), Decimal(note_eliminatoire)
    if not ecs or any(ec.moyenne is None for ec in ecs):
        details = [
            ResultatECCalcule(
                ec.code, ec.moyenne, None if ec.moyenne is None else ec.moyenne >= ec.note_minimale, False
            )
            for ec in ecs
        ]
        return ResultatUECalcule(moyenne=None, complete=False, validee=None, credits_acquis=0, ecs=details)
    moyenne = arrondir(sum((ec.moyenne for ec in ecs), Decimal("0")) / len(ecs))
    validee = moyenne >= valide_a and all(ec.moyenne >= note_eliminatoire for ec in ecs)
    details = [
        ResultatECCalcule(
            code=ec.code,
            moyenne=ec.moyenne,
            valide=ec.moyenne >= ec.note_minimale,
            rattrapage=not validee and ec.moyenne < ec.note_minimale,
        )
        for ec in ecs
    ]
    return ResultatUECalcule(
        moyenne=moyenne, complete=True, validee=validee, credits_acquis=credits if validee else 0, ecs=details
    )


def moyenne_ponderee(moyennes_et_credits):
    """Moyenne du semestre ou de l'année = moyenne des UE pondérée par leurs crédits (RG-VAL-05).

    ``moyennes_et_credits`` : [(moyenne de l'UE, crédits)]. None si une moyenne manque.
    """
    elements = list(moyennes_et_credits)
    if not elements or any(moyenne is None for moyenne, _ in elements):
        return None
    total_credits = sum(credits for _, credits in elements)
    if total_credits == 0:
        return None
    return arrondir(sum((Decimal(m) * credits for m, credits in elements), Decimal("0")) / total_credits)


ADMIS = "ADMIS"
ADMIS_AVEC_DETTE = "ADMIS_AVEC_DETTE"
REDOUBLE = "REDOUBLE"


def decision_annuelle(credits_acquis, credits_annee, credits_passage):
    """RG-VAL-07 : tous les crédits de l'année → Admis ; au moins le minimum → Admis avec dette ; sinon Redouble."""
    if credits_acquis >= credits_annee:
        return ADMIS
    if credits_acquis >= credits_passage:
        return ADMIS_AVEC_DETTE
    return REDOUBLE
