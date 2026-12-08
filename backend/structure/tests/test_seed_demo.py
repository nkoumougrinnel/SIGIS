"""seed_demo : programme officiel, année, sections, comptes de démo ; idempotente."""
import pytest
from django.core.management import call_command

from admission.models import Candidature, VagueAdmission
from comptes.models import Role, Utilisateur
from scolarite.models import Etudiant
from scolarite.models import Affectation, Section
from structure.management.commands.seed_demo import MOT_DE_PASSE_DEMO
from structure.models import EC, UE, AnneeAcademique, Composante, Periode

pytestmark = pytest.mark.django_db


def _comptages():
    return (
        VagueAdmission.objects.count(),
        Candidature.objects.count(),
        Etudiant.objects.count(),
        UE.objects.count(),
        EC.objects.count(),
        Composante.objects.count(),
        AnneeAcademique.objects.count(),
        Periode.objects.count(),
        Section.objects.count(),
        Utilisateur.objects.count(),
        Affectation.objects.count(),
    )


def test_seed_demo_charge_le_programme_officiel_et_est_idempotente(client):
    call_command("seed_demo", stdout=open("/dev/null", "w"))
    premiers = _comptages()
    call_command("seed_demo", stdout=open("/dev/null", "w"))

    assert _comptages() == premiers
    # Programme officiel : 12 programmes, 70 UE, 30 crédits par semestre et par spécialité.
    assert UE.objects.count() == 70
    for semestre, specialites in [(1, ["TC"]), (2, ["TC"]), (3, ["TC"]), (4, ["IR", "RC", "RT"]), (6, ["IR", "RC", "RT"])]:
        for specialite in specialites:
            ues = UE.objects.filter(semestre=semestre, specialite__code=specialite)
            assert sum(ue.credits for ue in ues) == 30
    # Chaque EC totalise 100 % (RG-NOT-02).
    for ec in EC.objects.prefetch_related("composantes"):
        assert sum(c.poids for c in ec.composantes.all()) == 100
    analyse = EC.objects.get(code="IT111")
    assert {c.type: c.poids for c in analyse.composantes.all()} == {"CC": 20, "TP": 20, "SN": 60}
    assert AnneeAcademique.objects.get(libelle="2026-2027").statut == AnneeAcademique.Statut.ACTIVE
    assert Section.objects.filter(niveau=1).count() == 6


def test_seed_demo_comptes_par_role_connectables(client):
    call_command("seed_demo", stdout=open("/dev/null", "w"))

    for role in (Role.ADMIN, Role.SCOLARITE, Role.ENSEIGNANT):
        assert Utilisateur.objects.filter(role=role).exists()
    reponse = client.post(
        "/api/v1/auth/token/", {"identifiant": "eric.manga@supptic.cm", "mot_de_passe": MOT_DE_PASSE_DEMO}
    )
    assert reponse.status_code == 200
    assert reponse.json()["utilisateur"]["role"] == "ADMIN"


def test_programme_s1_visible_apres_seed(client_de):
    """Feuille de route, lot 2 : « programme S1 visible »."""
    call_command("seed_demo", stdout=open("/dev/null", "w"))
    enseignant = Utilisateur.objects.get(email="paul.ndongo@supptic.cm")

    reponse = client_de(enseignant).get("/api/v1/ues/?semestre=1&specialite=TC")

    assert reponse.status_code == 200
    assert [ue["code"] for ue in reponse.json()["results"]] == ["IT11", "IT12", "IT13", "IT14", "IT15"]


def test_seed_demo_admission_et_etudiante(client):
    call_command("seed_demo", stdout=open("/dev/null", "w"))

    assert VagueAdmission.en_cours().code_acces == "ADM-7K4Q-29"
    soumis = Candidature.objects.get(utilisateur__email="kevin.owona@exemple.cm")
    assert soumis.statut == Candidature.Statut.SOUMIS
    assert soumis.pieces.count() == 4
    inscription = Etudiant.objects.get(matricule="25T014").inscriptions.get()
    assert (inscription.classe.nom, inscription.groupe_tp.nom, inscription.statut) == ("A", "G2", "VALIDEE")
    assert inscription.lignes.count() == EC.objects.filter(ue__semestre__in=[1, 2]).count()
    reponse = client.post("/api/v1/auth/token/", {"identifiant": "25T014", "mot_de_passe": MOT_DE_PASSE_DEMO})
    assert reponse.status_code == 200


def test_seed_demo_notes_coherentes_avec_les_maquettes():
    """Mes-notes : IT11 10,60 validée par compensation, IT12 9,50 avec 2 EC au rattrapage ;
    toutes notes comprises (IT141 en cours de saisie), semestre 11,86 et 23 crédits sur 30."""
    from resultats.services import resultats_semestre

    call_command("seed_demo", stdout=open("/dev/null", "w"))
    call_command("seed_demo", stdout=open("/dev/null", "w"))
    inscription = Etudiant.objects.get(matricule="25T014").inscriptions.get()

    publiees = resultats_semestre(inscription, 1)
    ues = {ue["code"]: ue for ue in publiees["ues"]}
    assert (ues["IT11"]["moyenne"], ues["IT11"]["validee"]) == (10.6, True)
    assert (ues["IT12"]["moyenne"], ues["IT12"]["validee"]) == (9.5, False)
    assert publiees["rattrapage"]["ecs"] == ["IT122", "IT123"]
    assert ues["IT14"]["complete"] is False  # IT141 : SN en brouillon, CC et TP soumises

    toutes = resultats_semestre(inscription, 1, publiees_seulement=False)
    assert toutes["moyenne"] == 11.86
    assert toutes["credits"] == {"acquis": 23, "total": 30}


def test_seed_demo_scenario_7_admis_avec_dette():
    from resultats.cloture import apercu

    call_command("seed_demo", stdout=open("/dev/null", "w"))
    annee = AnneeAcademique.objects.get(libelle="2026-2027")

    resultat = apercu(annee)

    assert resultat["annee_suivante"] == "2027-2028"
    serge = next(e for e in resultat["etudiants"] if e["matricule"] == "25T031")
    assert (serge["credits"], serge["decision"], serge["niveau_suivant"]) == (48, "ADMIS_AVEC_DETTE", 2)
    assert sorted(serge["dettes"]) == ["IT121", "IT122", "IT123", "IT221", "IT222"]
    # Tant que les notes d'IT141 ne sont pas publiées, la clôture est bloquée.
    assert [b["code"] for b in resultat["bloquants"]] == ["notes_non_publiees"]
