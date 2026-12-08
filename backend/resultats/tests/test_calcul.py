"""Cas T-CAL de docs/tests.md sur les fonctions pures de resultats/calcul.py (aucune base de données).

EC réels du semestre 1 ; valeurs d'exemple de docs/tests.md : CC 40 / SN 60 sans TP,
CC 20 / TP 20 / SN 60 avec TP, note éliminatoire 7.
"""
from decimal import Decimal as D

from resultats.calcul import (
    ADMIS,
    ADMIS_AVEC_DETTE,
    REDOUBLE,
    EntreeEC,
    NoteComposante,
    arrondir,
    decision_annuelle,
    moyenne_ec,
    moyenne_ponderee,
    resultat_ue,
)

SANS_TP = {"CC": 40, "SN": 60}
AVEC_TP = {"CC": 20, "TP": 20, "SN": 60}
ELIMINATOIRE = D("7")


def n(valeur):
    return NoteComposante(D(valeur))


def test_T_CAL_01_ec_sans_tp():
    """Algèbre 1 : CC 12, SN 14 → 12 × 0,4 + 14 × 0,6 = 13,20."""
    assert moyenne_ec({"CC": n("12"), "SN": n("14")}, SANS_TP) == D("13.20")


def test_T_CAL_02_ec_avec_tp():
    """Analyse 1 : CC 10, TP 15, SN 12 → 2 + 3 + 7,2 = 12,20."""
    assert moyenne_ec({"CC": n("10"), "TP": n("15"), "SN": n("12")}, AVEC_TP) == D("12.20")


def test_T_CAL_03_compensation():
    """IT11 (validée à 10) : Analyse 1 = 13,20 (min 12), Algèbre 1 = 8,00 (min 10)."""
    ue = resultat_ue(
        [EntreeEC("IT111", D("13.20"), D("12")), EntreeEC("IT112", D("8.00"), D("10"))],
        valide_a=D("10"),
        note_eliminatoire=ELIMINATOIRE,
        credits=5,
    )

    assert ue.moyenne == D("10.60")
    assert ue.validee is True
    assert ue.credits_acquis == 5
    assert ue.ecs_rattrapage == []
    # Algèbre 1 n'est pas validé seul, mais il est compensé.
    assert [ec.valide for ec in ue.ecs] == [True, False]


def test_T_CAL_04_note_eliminatoire():
    """IT11 : Analyse 1 = 13,20, Algèbre 1 = 6,50 → 9,85, non validée ; rattrapage Algèbre 1 seulement."""
    ue = resultat_ue(
        [EntreeEC("IT111", D("13.20"), D("12")), EntreeEC("IT112", D("6.50"), D("10"))],
        valide_a=D("10"),
        note_eliminatoire=ELIMINATOIRE,
        credits=5,
    )

    assert ue.moyenne == D("9.85")
    assert ue.validee is False
    assert ue.credits_acquis == 0
    assert ue.ecs_rattrapage == ["IT112"]


def test_T_CAL_04_note_eliminatoire_bloque_meme_avec_moyenne_suffisante():
    """RG-VAL-04 : un EC sous 7 empêche la validation même si la moyenne atteint le seuil."""
    ue = resultat_ue(
        [EntreeEC("IT111", D("16.00"), D("10")), EntreeEC("IT112", D("6.50"), D("10"))],
        valide_a=D("10"),
        note_eliminatoire=ELIMINATOIRE,
        credits=5,
    )

    assert ue.moyenne == D("11.25")
    assert ue.validee is False
    assert ue.ecs_rattrapage == ["IT112"]


def test_T_CAL_05_rattrapage_des_seuls_ec_sous_leur_minimum():
    """IT12 : Optique 12,00 (min 12), Électromagnétisme 7,50, Électrocinétique 9,00 (min 10)."""
    ue = resultat_ue(
        [
            EntreeEC("IT121", D("12.00"), D("12")),
            EntreeEC("IT122", D("7.50"), D("10")),
            EntreeEC("IT123", D("9.00"), D("10")),
        ],
        valide_a=D("10"),
        note_eliminatoire=ELIMINATOIRE,
        credits=7,
    )

    assert ue.moyenne == D("9.50")
    assert ue.validee is False
    assert ue.ecs_rattrapage == ["IT122", "IT123"]


def test_T_CAL_06_rattrapage_remplace_la_sn():
    """Algèbre 1 : CC 8, SN 5,5, rattrapage 11 → 3,2 + 6,6 = 9,80 ; IT11 = 11,50 → validée."""
    algebre = moyenne_ec({"CC": n("8"), "SN": n("5.5"), "RATTRAPAGE": n("11")}, SANS_TP)
    assert algebre == D("9.80")

    ue = resultat_ue(
        [EntreeEC("IT111", D("13.20"), D("12")), EntreeEC("IT112", algebre, D("10"))],
        valide_a=D("10"),
        note_eliminatoire=ELIMINATOIRE,
        credits=5,
    )
    assert ue.moyenne == D("11.50")
    assert ue.validee is True


def test_T_CAL_07_moyenne_du_semestre_ponderee_par_les_credits():
    """IT11 (5 cr) = 11,50 ; IT15 (4 cr) = 14,00 → (57,5 + 56) ÷ 9 = 12,61."""
    assert moyenne_ponderee([(D("11.50"), 5), (D("14.00"), 4)]) == D("12.61")


def test_T_CAL_08_absence_compte_zero():
    """CC 15, SN = ABS → 6,00 ; la mention ABS reste distincte d'un 0."""
    absent = NoteComposante(None, absent=True)

    assert moyenne_ec({"CC": n("15"), "SN": absent}, SANS_TP) == D("6.00")
    assert absent.absent is True and absent.valeur is None


def test_T_CAL_10_decision_annuelle():
    """60 → Admis ; 48 → Admis avec dette ; 36 → Redouble (seuils lus dans Parametre par l'appelant)."""
    assert decision_annuelle(60, 60, 42) == ADMIS
    assert decision_annuelle(48, 60, 42) == ADMIS_AVEC_DETTE
    assert decision_annuelle(36, 60, 42) == REDOUBLE
    assert decision_annuelle(42, 60, 42) == ADMIS_AVEC_DETTE


def test_T_CAL_12_arrondi_avant_comparaison():
    """Moyenne d'UE 9,996 → arrondie à 10,00 → validée."""
    assert arrondir(D("9.996")) == D("10.00")
    assert arrondir(D("12.555")) == D("12.56")  # ROUND_HALF_UP
    ue = resultat_ue(
        [EntreeEC("A", D("10.00"), D("10")), EntreeEC("B", D("10.00"), D("10")), EntreeEC("C", D("9.99"), D("10"))],
        valide_a=D("10"),
        note_eliminatoire=ELIMINATOIRE,
        credits=3,
    )
    # (10 + 10 + 9,99) ÷ 3 = 9,99666… → 10,00
    assert ue.moyenne == D("10.00")
    assert ue.validee is True


def test_ec_incomplet_pas_de_moyenne_ni_de_decision():
    assert moyenne_ec({"CC": n("12")}, SANS_TP) is None
    ue = resultat_ue([EntreeEC("IT111", None, D("10")), EntreeEC("IT112", D("12"), D("10"))], D("10"), ELIMINATOIRE, 5)
    assert (ue.complete, ue.moyenne, ue.validee, ue.credits_acquis) == (False, None, None, 0)
    assert moyenne_ponderee([(None, 5), (D("12"), 4)]) is None


def test_note_unique():
    assert moyenne_ec({"NOTE": n("15")}, {"NOTE": 100}) == D("15.00")


def test_rattrapage_sans_plafond():
    """RG-NOT-07 : la note de rattrapage remplace la SN, sans plafond."""
    assert moyenne_ec({"CC": n("10"), "SN": n("4"), "RATTRAPAGE": n("18")}, SANS_TP) == D("14.80")
