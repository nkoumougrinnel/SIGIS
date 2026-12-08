"""F22 : clôture de l'année ; T-CAL-10, T-CAL-11, T-AZ-13 (RG-VAL-07 à 09, RG-INS-02)."""
from datetime import date, timedelta
from decimal import Decimal

import pytest
from django.utils import timezone

from comptes.models import Role
from notes.models import Note
from resultats.models import ResultatUE
from scolarite.models import Etudiant, Inscription, LigneInscription
from structure.models import EC, UE, AnneeAcademique, Composante, Periode, Specialite

pytestmark = pytest.mark.django_db

# Programme réduit à 60 crédits par niveau, une note unique par EC (min 10, UE validée à 10).
PROGRAMME = [
    # code, spécialité, semestre, crédits
    ("U11", "TC", 1, 12), ("U12", "TC", 1, 12), ("U13", "TC", 1, 6),
    ("U21", "TC", 2, 12), ("U22", "TC", 2, 12), ("U23", "TC", 2, 6),
    ("U31", "TC", 3, 30), ("U41", "IR", 4, 30), ("U51", "IR", 5, 30), ("U61", "IR", 6, 30),
]


@pytest.fixture
def programme(db):
    ecs = {}
    for code, specialite, semestre, credits in PROGRAMME:
        ue = UE.objects.create(
            code=code, specialite=Specialite.objects.get(code=specialite), semestre=semestre, categorie="FONDAMENTALE", credits=credits, valide_a=10
        )
        ec = EC.objects.create(ue=ue, code=f"{code}1", intitule=f"EC {code}", note_minimale=10)
        Composante.objects.create(ec=ec, type="NOTE", poids=100)
        ecs[code] = ec
    return ecs


@pytest.fixture
def annees(annee_active):
    suivante = AnneeAcademique.objects.create(libelle="2027-2028", date_debut=date(2027, 9, 13), date_fin=date(2028, 7, 14))
    return annee_active, suivante


@pytest.fixture
def scolarite(creer_utilisateur):
    return creer_utilisateur(Role.SCOLARITE)


@pytest.fixture
def inscrire(creer_utilisateur, annees, programme):
    """Inscrit un étudiant validé, au niveau et dans la spécialité donnés, et publie ses notes."""
    annee = annees[0]

    def _inscrire(matricule, niveau=1, specialite="TC", notes=None, dettes=None):
        utilisateur = creer_utilisateur(Role.ETUDIANT)
        etudiant = Etudiant.objects.create(utilisateur=utilisateur, matricule=matricule, date_naissance=date(2006, 1, 1))
        inscription = Inscription.proposer(etudiant, annee, niveau, Specialite.objects.get(code=specialite))
        inscription.statut = Inscription.Statut.VALIDEE
        inscription.save()
        for code, valeur in (dettes or {}).items():
            LigneInscription.objects.create(inscription=inscription, ec=programme[code], en_dette=True)
        valeurs = {code: "12" for code, _s, sem, _c in PROGRAMME if sem in (2 * niveau - 1, 2 * niveau) and _s in ("TC", specialite)}
        valeurs.update(notes or {})
        valeurs.update(dettes or {})
        for ligne in inscription.lignes.select_related("ec__ue"):
            valeur = valeurs.get(ligne.ec.ue.code)
            if valeur is not None:
                Note.objects.create(ligne=ligne, type="NOTE", valeur=Decimal(valeur), statut="PUBLIEE")
        return inscription

    return _inscrire


def cloturer(client_de, scolarite, annee, confirmation=None):
    return client_de(scolarite).post(
        f"/api/v1/annees/{annee.id}/cloturer/", {"confirmation": confirmation or annee.libelle}, format="json"
    )


def test_T_CAL_10_decisions_a_la_cloture(client_de, scolarite, annees, inscrire, programme):
    """Crédits annuels 60 ; 48 ; 36 → Admis ; Admis avec dette ; Redouble (RG-VAL-07)."""
    annee, suivante = annees
    admis = inscrire("26T001")
    avec_dette = inscrire("26T002", notes={"U11": "8"})  # 60 - 12 = 48
    redouble = inscrire("26T003", notes={"U11": "8", "U12": "5"})  # 60 - 24 = 36

    apercu = client_de(scolarite).get(f"/api/v1/annees/{annee.id}/cloture/apercu/")
    assert apercu.status_code == 200
    assert {k: apercu.json()[k] for k in ("admis", "admis_avec_dette", "redoublants", "inscriptions_a_creer")} == {
        "admis": 1,
        "admis_avec_dette": 1,
        "redoublants": 1,
        "inscriptions_a_creer": 3,
    }
    assert apercu.json()["bloquants"] == []

    reponse = cloturer(client_de, scolarite, annee)

    assert reponse.status_code == 200
    assert reponse.json()["inscriptions_creees"] == 3
    for inscription, decision, credits in [(admis, "ADMIS", 60), (avec_dette, "ADMIS_AVEC_DETTE", 48), (redouble, "REDOUBLE", 36)]:
        inscription.refresh_from_db()
        assert inscription.decision == decision
        assert sum(r.credits_acquis for r in inscription.resultats_ue.all()) == credits
    annee.refresh_from_db()
    assert annee.statut == AnneeAcademique.Statut.CLOTUREE

    # Inscriptions proposées de l'année suivante, dettes comprises (RG-VAL-09, RG-INS-02).
    suite_admis = admis.etudiant.inscriptions.get(annee=suivante)
    assert (suite_admis.niveau, suite_admis.statut) == (2, "PROPOSEE")
    assert list(suite_admis.lignes.values_list("ec__code", "en_dette")) == [("U311", False)]
    suite_dette = avec_dette.etudiant.inscriptions.get(annee=suivante)
    assert suite_dette.niveau == 2
    assert sorted(suite_dette.lignes.values_list("ec__code", "en_dette")) == [("U111", True), ("U311", False)]
    suite_redouble = redouble.etudiant.inscriptions.get(annee=suivante)
    assert suite_redouble.niveau == 1
    assert suite_redouble.lignes.count() == 6
    assert not suite_redouble.lignes.filter(en_dette=True).exists()


def test_T_CAL_11_dette_non_soldee_bloque_le_passage(client_de, scolarite, annees, inscrire):
    """Niveau 2 à 60 crédits, dette de niveau 1 non soldée → passage en niveau 3 refusé (RG-VAL-08)."""
    annee, suivante = annees
    bloque = inscrire("25T001", niveau=2, specialite="IR", dettes={"U11": "6"})
    solde = inscrire("25T002", niveau=2, specialite="IR", dettes={"U11": "11"})

    apercu = client_de(scolarite).get(f"/api/v1/annees/{annee.id}/cloture/apercu/").json()
    lignes = {e["matricule"]: e for e in apercu["etudiants"]}
    assert lignes["25T001"]["credits"] == 60
    assert lignes["25T001"]["passage_refuse"] is True
    assert lignes["25T001"]["niveau_suivant"] == 2
    assert lignes["25T002"]["niveau_suivant"] == 3

    assert cloturer(client_de, scolarite, annee).status_code == 200

    suite = bloque.etudiant.inscriptions.get(annee=suivante)
    assert suite.niveau == 2
    assert suite.lignes.get(ec__code="U111").en_dette is True
    suite_solde = solde.etudiant.inscriptions.get(annee=suivante)
    assert suite_solde.niveau == 3
    assert not suite_solde.lignes.filter(en_dette=True).exists()


def test_niveau_3_admis_sans_inscription_suivante(client_de, scolarite, annees, inscrire):
    annee, suivante = annees
    diplome = inscrire("24T001", niveau=3, specialite="IR")

    reponse = cloturer(client_de, scolarite, annee)

    assert reponse.status_code == 200
    assert not diplome.etudiant.inscriptions.filter(annee=suivante).exists()


def test_cloture_confirmation_incorrecte_400(client_de, scolarite, annees, inscrire):
    annee, _ = annees
    inscrire("26T001")

    reponse = cloturer(client_de, scolarite, annee, confirmation="2026")

    assert reponse.status_code == 400
    assert list(reponse.json()["erreurs"]) == ["confirmation"]
    annee.refresh_from_db()
    assert annee.statut == AnneeAcademique.Statut.ACTIVE


def test_cloture_notes_non_publiees_409(client_de, scolarite, annees, inscrire):
    annee, _ = annees
    inscription = inscrire("26T001")
    Note.objects.filter(ligne__inscription=inscription).update(statut="SOUMISE")

    reponse = cloturer(client_de, scolarite, annee)

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "notes_non_publiees"
    assert not ResultatUE.objects.exists()


def test_cloture_rattrapage_non_termine_409(client_de, scolarite, annees, inscrire):
    annee, _ = annees
    inscrire("26T001")
    maintenant = timezone.now()
    Periode.objects.create(annee=annee, type="RATTRAPAGE", semestre=2, debut=maintenant, fin=maintenant + timedelta(days=2), ouverte=True)

    reponse = cloturer(client_de, scolarite, annee)

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "rattrapage_non_termine"


def test_cloture_sans_annee_suivante_409(client_de, scolarite, annee_active, programme):
    reponse = cloturer(client_de, scolarite, annee_active)

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "annee_suivante_absente"


def test_cloturer_deux_fois_409(client_de, scolarite, annees, inscrire):
    annee, _ = annees
    inscrire("26T001")
    cloturer(client_de, scolarite, annee)

    assert cloturer(client_de, scolarite, annee).status_code == 409


@pytest.mark.parametrize("role", [Role.ADMIN, Role.ENSEIGNANT, Role.ETUDIANT])
def test_cloture_reservee_a_la_scolarite(client_de, creer_utilisateur, annees, role):
    annee, _ = annees
    api = client_de(creer_utilisateur(role))

    assert api.get(f"/api/v1/annees/{annee.id}/cloture/apercu/").status_code == 403
    assert api.post(f"/api/v1/annees/{annee.id}/cloturer/", {"confirmation": annee.libelle}, format="json").status_code == 403


def test_T_AZ_13_modification_d_une_note_apres_la_cloture(client_de, scolarite, annees, inscrire):
    annee, _ = annees
    inscription = inscrire("26T001")
    cloturer(client_de, scolarite, annee)
    note = Note.objects.filter(ligne__inscription=inscription).first()

    reponse = client_de(scolarite).post(f"/api/v1/notes/{note.id}/corriger/", {"valeur": 15, "motif": "Erreur"}, format="json")

    assert reponse.status_code == 409
    assert reponse.json()["code"] == "annee_cloturee"
    note.refresh_from_db()
    assert note.valeur == Decimal("12")
