"""Données de démonstration (CLAUDE.md, « Commande seed_demo »). Idempotente.

Lot 2 : programme officiel ITT (data/programmes_itt.json), année 2026-2027 et ses
périodes, sections de l'ITT1, comptes de démo du personnel et affectations des
maquettes. Lot 3 : vague d'admission et son code, deux candidats, une étudiante.
Les notes de démo arrivent avec le lot 4.

Les personnes sont fictives (noms des maquettes) ; le mot de passe de démo est
affiché à la fin de la commande.
"""
import json
import os
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from admission.models import Candidature, Piece, VagueAdmission
from comptes.models import Role, Utilisateur
from scolarite.models import Affectation, Etudiant, Inscription, Section
from structure.models import EC, UE, AnneeAcademique, Composante, Periode, Specialite, liste_parametre

MOT_DE_PASSE_DEMO = "Demo-SIGIS-2026"

NOMS_SPECIALITES = dict(Specialite.Code.choices)

# Comptes fictifs, repris des maquettes (docs/maquettes/).
COMPTES = [
    ("eric.manga@supptic.cm", "MANGA", "Éric", Role.ADMIN),
    ("ruth.biyong@supptic.cm", "BIYONG", "Ruth", Role.SCOLARITE),
    ("paul.ndongo@supptic.cm", "NDONGO", "Paul", Role.ENSEIGNANT),
    ("carine.ebode@supptic.cm", "EBODE", "Carine", Role.ENSEIGNANT),
    ("joseph.ateba@supptic.cm", "ATEBA", "Joseph", Role.ENSEIGNANT),
    ("sylvie.ondoa@supptic.cm", "ONDOA", "Sylvie", Role.ENSEIGNANT),
    ("alain.fouda@supptic.cm", "FOUDA", "Alain", Role.ENSEIGNANT),
]

# Lot 3 : admission (code de l'exemple de docs/api.md), candidats et étudiante fictifs des maquettes.
CODE_ACCES_DEMO = "ADM-7K4Q-29"
CANDIDATS = [
    # email, nom, prénoms, naissance, statut du dossier (les dossiers soumis ont leurs 4 pièces)
    ("christelle.abena@exemple.cm", "ABENA MEKONGO", "Christelle Danielle", date(2007, 3, 12), Candidature.Statut.BROUILLON),
    ("kevin.owona@exemple.cm", "OWONA NDI", "Kevin Junior", date(2007, 8, 21), Candidature.Statut.SOUMIS),
]
ETUDIANTE = {
    "email": "aicha.mbarga@exemple.cm",
    "nom": "MBARGA ONANA",
    "prenoms": "Aïcha Laure",
    "telephone": "677451209",
    "matricule": "25T014",
    "date_naissance": date(2007, 6, 4),
    "classe": "A",
    "groupe_tp": "G2",
}
# Fichier PDF minimal servant de pièce de démonstration.
PDF_DEMO = b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n"

ANNEE = ("2026-2027", date(2026, 9, 14), date(2027, 7, 16))

# ITT1 : classes A et B, groupes de TP G1 à G4 (référentiel, partie 4).
SECTIONS_ITT1 = [("A", Section.Type.CLASSE), ("B", Section.Type.CLASSE)] + [
    (f"G{i}", Section.Type.GROUPE_TP) for i in range(1, 5)
]

# Affectations de la maquette Admin-affectations (EC, section, intervention, enseignant).
AFFECTATIONS = [
    ("IT141", "A", Affectation.Intervention.CLASSE, "paul.ndongo@supptic.cm"),
    ("IT141", "B", Affectation.Intervention.CLASSE, "paul.ndongo@supptic.cm"),
    ("IT141", "G1", Affectation.Intervention.TP, "carine.ebode@supptic.cm"),
    ("IT141", "G2", Affectation.Intervention.TP, "paul.ndongo@supptic.cm"),
    ("IT111", "A", Affectation.Intervention.CLASSE, "joseph.ateba@supptic.cm"),
    ("IT132", "A", Affectation.Intervention.CLASSE, "sylvie.ondoa@supptic.cm"),
]


def _instant(annee, mois, jour, heure=0, minute=0):
    return timezone.make_aware(datetime(annee, mois, jour, heure, minute))


# Périodes de démo (exemples de docs/api.md : saisie jusqu'au 18 déc., rattrapage du 12 au 16 janv.).
PERIODES = [
    (Periode.Type.INSCRIPTION, None, _instant(2026, 9, 14), _instant(2026, 12, 31, 23, 59), True),
    (Periode.Type.SAISIE, 1, _instant(2026, 11, 2), _instant(2026, 12, 18, 23, 59), True),
    (Periode.Type.RATTRAPAGE, 1, _instant(2027, 1, 12), _instant(2027, 1, 16, 23, 59), False),
]


def chemins_programme():
    """Emplacements possibles de programmes_itt.json, hors conteneur et dans le conteneur."""
    if os.environ.get("SIGIS_PROGRAMMES"):
        yield Path(os.environ["SIGIS_PROGRAMMES"])
    yield settings.BASE_DIR.parent / "data" / "programmes_itt.json"
    yield settings.BASE_DIR / "data" / "programmes_itt.json"


class Command(BaseCommand):
    help = "Charge le programme officiel ITT et les données de démonstration (idempotente)."

    def add_arguments(self, parser):
        parser.add_argument("--programme", help="Chemin de programmes_itt.json (sinon data/ du dépôt).")

    def handle(self, *args, **options):
        chemin = self._trouver_programme(options.get("programme"))
        programme = json.loads(chemin.read_text(encoding="utf-8"))
        with transaction.atomic():
            nb_ue, nb_ec = self._charger_programme(programme)
            annee = self._annee()
            self._periodes(annee)
            sections = self._sections(annee)
            comptes = self._comptes()
            nb_aff = self._affectations(sections, comptes)
            vague = self._vague(annee)
            self._candidats(vague)
            self._etudiante(annee, sections)
        self.stdout.write(self.style.SUCCESS(f"Programme chargé depuis {chemin} : {nb_ue} UE, {nb_ec} EC."))
        self.stdout.write(f"Année {annee.libelle} ({annee.get_statut_display()}), {len(sections)} sections ITT1, {nb_aff} affectations.")
        self.stdout.write("Comptes de démo (personnes fictives), mot de passe commun : " + MOT_DE_PASSE_DEMO)
        for email, _nom, _prenoms, role in COMPTES:
            self.stdout.write(f"  {role.label:<15} {email}")
        self.stdout.write(f"  {'Candidat':<15} " + ", ".join(c[0] for c in CANDIDATS))
        self.stdout.write(f"  {'Étudiant':<15} {ETUDIANTE['email']} ou matricule {ETUDIANTE['matricule']}")
        self.stdout.write("Un compte déjà présent garde son mot de passe actuel.")
        etat = "ouverte" if vague.ouverte else "fermée"
        self.stdout.write(f"Code d'accès de la vague d'admission ({etat}) : {vague.code_acces}")

    def _trouver_programme(self, option):
        candidats = [Path(option)] if option else list(chemins_programme())
        for chemin in candidats:
            if chemin.is_file():
                return chemin
        raise CommandError(
            "Fichier programmes_itt.json introuvable. Essayé : "
            + ", ".join(str(c) for c in candidats)
            + ". Utilisez --programme ou la variable SIGIS_PROGRAMMES."
        )

    def _charger_programme(self, donnees):
        """UE, EC et composantes du programme officiel ; les valeurs du fichier font foi."""
        specialites = {}
        for code, nom in NOMS_SPECIALITES.items():
            specialites[code], _ = Specialite.objects.update_or_create(code=code, defaults={"nom": nom})
        nb_ue = nb_ec = 0
        for programme in donnees["programmes"]:
            semestre = int(programme["semestre"].lstrip("S"))
            specialite = specialites[programme["specialite"]]
            for ue_json in programme["ues"]:
                ue, _ = UE.objects.update_or_create(
                    code=ue_json["code"],
                    specialite=specialite,
                    defaults={
                        "semestre": semestre,
                        "categorie": ue_json["categorie"].upper(),
                        "credits": ue_json["credits"],
                        "valide_a": Decimal(str(ue_json["valide_a"])),
                    },
                )
                nb_ue += 1
                for ec_json in ue_json["ecs"]:
                    heures = ec_json.get("heures", {})
                    ec, _ = EC.objects.update_or_create(
                        ue=ue,
                        code=ec_json["code"],
                        defaults={
                            "intitule": ec_json["intitule"],
                            "note_minimale": Decimal(str(ec_json["note_minimale"])),
                            "heures_cm": heures.get("CM", 0),
                            "heures_td": heures.get("TD", 0),
                            "heures_tp": heures.get("TP", 0),
                        },
                    )
                    nb_ec += 1
                    ponderation = ec_json["ponderation"]
                    ec.composantes.exclude(type__in=ponderation).delete()
                    for type_, poids in ponderation.items():
                        Composante.objects.update_or_create(ec=ec, type=type_, defaults={"poids": poids})
        return nb_ue, nb_ec

    def _annee(self):
        libelle, debut, fin = ANNEE
        annee, _ = AnneeAcademique.objects.get_or_create(
            libelle=libelle, defaults={"date_debut": debut, "date_fin": fin}
        )
        if annee.statut == AnneeAcademique.Statut.PREPARATION and AnneeAcademique.active() is None:
            annee.activer()
        return annee

    def _periodes(self, annee):
        for type_, semestre, debut, fin, ouverte in PERIODES:
            Periode.objects.get_or_create(
                annee=annee, type=type_, semestre=semestre, defaults={"debut": debut, "fin": fin, "ouverte": ouverte}
            )

    def _sections(self, annee):
        tc = Specialite.objects.get(code=Specialite.Code.TC)
        sections = {}
        for nom, type_ in SECTIONS_ITT1:
            sections[nom], _ = Section.objects.get_or_create(annee=annee, niveau=1, specialite=tc, type=type_, nom=nom)
        return sections

    def _comptes(self):
        comptes = {}
        for email, nom, prenoms, role in COMPTES:
            comptes[email] = self._compte(email, nom, prenoms, role)
        return comptes

    def _affectations(self, sections, comptes):
        for code_ec, nom_section, intervention, email in AFFECTATIONS:
            section = sections[nom_section]
            ec = EC.objects.get(code=code_ec, ue__specialite__code=Specialite.Code.TC)
            Affectation.objects.get_or_create(
                ec=ec, section=section, defaults={"enseignant": comptes[email], "intervention": intervention}
            )
        return len(AFFECTATIONS)

    def _vague(self, annee):
        """Vague ouverte en décembre 2026 ; un code régénéré depuis est conservé."""
        vague = VagueAdmission.objects.filter(annee=annee).order_by("-id").first()
        if vague is None:
            vague = VagueAdmission.objects.create(
                annee=annee,
                code_acces=CODE_ACCES_DEMO,
                debut=_instant(2026, 12, 1),
                fin=_instant(2026, 12, 31, 23, 59),
            )
        return vague

    def _compte(self, email, nom, prenoms, role, **champs):
        compte = Utilisateur.objects.filter(email__iexact=email).first()
        if compte is None:
            compte = Utilisateur.objects.create_user(
                email=email, password=MOT_DE_PASSE_DEMO, nom=nom, prenoms=prenoms, role=role, mdp_provisoire=False, **champs
            )
        return compte

    def _candidats(self, vague):
        for email, nom, prenoms, naissance, statut in CANDIDATS:
            compte = self._compte(email, nom, prenoms, Role.CANDIDAT)
            if compte.candidatures.exists():
                continue
            candidature = Candidature.objects.create(utilisateur=compte, vague=vague, date_naissance=naissance)
            if statut == Candidature.Statut.SOUMIS:
                for type_ in liste_parametre("pieces_obligatoires"):
                    piece = Piece(candidature=candidature, type=type_, nom_original=f"{type_.lower()}.pdf")
                    piece.fichier.save(piece.nom_original, ContentFile(PDF_DEMO), save=True)
                # Transition réelle du modèle (RG-ADM-01).
                candidature.soumettre()

    def _etudiante(self, annee, sections):
        """Étudiante de ITT1 · A · G2, inscription validée (données des maquettes Android)."""
        d = ETUDIANTE
        compte = self._compte(d["email"], d["nom"], d["prenoms"], Role.ETUDIANT, telephone=d["telephone"])
        etudiant, _ = Etudiant.objects.get_or_create(
            matricule=d["matricule"], defaults={"utilisateur": compte, "date_naissance": d["date_naissance"]}
        )
        if etudiant.inscriptions.filter(annee=annee).exists():
            return
        inscription = Inscription.proposer(etudiant, annee, niveau=1, specialite=Specialite.objects.get(code="TC"))
        # Données de démo : l'inscription est déjà confirmée et validée (maquette « Inscrite »).
        inscription.classe = sections[d["classe"]]
        inscription.groupe_tp = sections[d["groupe_tp"]]
        inscription.statut = Inscription.Statut.VALIDEE
        inscription.save()
