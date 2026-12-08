"""Vague d'admission, candidature et pièces (F06, F07, F08, F19). Champs : docs/uml/02-classes.md.

Transitions de la candidature (RG-ADM-01, docs/uml/04-etats.md) : uniquement par les
méthodes ci-dessous, qui vérifient l'état de départ (409 sinon).
"""
import secrets
import uuid
from pathlib import Path

from django.conf import settings
from django.db import models, transaction
from django.utils import timezone
from simple_history.models import HistoricalRecords

from comptes.models import Role
from sigis.exceptions import Conflit
from structure.models import AnneeAcademique, Specialite, liste_parametre

# Sans 0/O, 1/I : le code est communiqué en personne et recopié.
_ALPHABET_CODE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def generer_code_acces():
    """Code du type « ADM-7K4Q-29 » (docs/api.md)."""
    milieu = "".join(secrets.choice(_ALPHABET_CODE) for _ in range(4))
    fin = "".join(secrets.choice("0123456789") for _ in range(2))
    return f"ADM-{milieu}-{fin}"


class VagueAdmission(models.Model):
    """Vague d'admission et son code d'accès commun (RG-ADM-07, F19)."""

    annee = models.ForeignKey(AnneeAcademique, on_delete=models.PROTECT, related_name="vagues")
    code_acces = models.CharField("code d'accès", max_length=20, unique=True, default=generer_code_acces)
    debut = models.DateTimeField("début")
    fin = models.DateTimeField()
    active = models.BooleanField(default=True)

    class Meta:
        verbose_name = "vague d'admission"
        verbose_name_plural = "vagues d'admission"
        ordering = ["-id"]

    def __str__(self):
        return f"Admission {self.annee}"

    @classmethod
    def en_cours(cls):
        """La vague la plus récente : c'est elle que la scolarité gère."""
        return cls.objects.select_related("annee").order_by("-id").first()

    @property
    def ouverte(self):
        """RG-ADM-07 : code actif et période d'admission en cours."""
        return self.active and self.debut <= timezone.now() <= self.fin

    def regenerer_code(self):
        """RG-ADM-07 : l'ancien code cesse de fonctionner, un nouveau est généré."""
        code = generer_code_acces()
        while VagueAdmission.objects.filter(code_acces=code).exists():
            code = generer_code_acces()
        self.code_acces = code
        self.active = True
        self.save(update_fields=["code_acces", "active"])
        return code

    @classmethod
    def pour_code(cls, code):
        """Vague ouverte correspondant au code, ou None (code faux, désactivé ou hors période)."""
        vague = cls.objects.select_related("annee").filter(code_acces=(code or "").strip().upper()).first()
        if vague is None or not vague.ouverte:
            return None
        return vague


class Candidature(models.Model):
    class Statut(models.TextChoices):
        BROUILLON = "BROUILLON", "Brouillon"
        SOUMIS = "SOUMIS", "Soumis"
        EN_EXAMEN = "EN_EXAMEN", "En examen"
        COMPLEMENT_DEMANDE = "COMPLEMENT_DEMANDE", "Complément demandé"
        VALIDE = "VALIDE", "Validé"
        REJETE = "REJETE", "Rejeté"

    # RG-ADM-02 : seul un dossier dans ces états est modifiable par le candidat.
    STATUTS_MODIFIABLES = (Statut.BROUILLON, Statut.COMPLEMENT_DEMANDE)

    utilisateur = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="candidatures")
    vague = models.ForeignKey(VagueAdmission, on_delete=models.PROTECT, related_name="candidatures")
    etudiant = models.OneToOneField(
        "scolarite.Etudiant", on_delete=models.PROTECT, null=True, blank=True, related_name="candidature"
    )
    statut = models.CharField(max_length=18, choices=Statut.choices, default=Statut.BROUILLON)
    date_naissance = models.DateField("date de naissance")
    soumise_le = models.DateTimeField(null=True, blank=True)
    motif = models.TextField(blank=True)

    history = HistoricalRecords()

    class Meta:
        verbose_name = "candidature"
        ordering = ["-soumise_le", "-id"]

    def __str__(self):
        return f"Candidature de {self.utilisateur.nom_complet}"

    @property
    def modifiable(self):
        return self.statut in self.STATUTS_MODIFIABLES

    def verifier_modifiable(self):
        """RG-ADM-02 : après soumission, plus de modification sauf complément demandé."""
        if not self.modifiable:
            raise Conflit("Votre dossier est verrouillé : il a déjà été soumis.", code="dossier_verrouille")

    def _exiger(self, *statuts, message):
        if self.statut not in statuts:
            raise Conflit(message, code="statut_incompatible")

    def _changer(self, statut, **champs):
        self.statut = statut
        for champ, valeur in champs.items():
            setattr(self, champ, valeur)
        self.save()

    def types_manquants(self):
        deposes = {p.type for p in self.pieces.all()}
        return [t for t in liste_parametre("pieces_obligatoires") if t not in deposes]

    def soumettre(self):
        """Brouillon ou Complément demandé → Soumis (RG-ADM-01). 409 si une pièce obligatoire manque."""
        self._exiger(*self.STATUTS_MODIFIABLES, message="Ce dossier a déjà été soumis.")
        manquants = self.types_manquants()
        if manquants:
            raise Conflit(
                "Pièce obligatoire manquante : " + ", ".join(manquants) + ".", code="piece_obligatoire_manquante"
            )
        self._changer(self.Statut.SOUMIS, soumise_le=timezone.now())

    def examiner(self):
        """Soumis → En examen (scolarité)."""
        self._exiger(self.Statut.SOUMIS, message="Seul un dossier soumis peut être examiné.")
        self._changer(self.Statut.EN_EXAMEN)

    def rejeter(self, motif):
        """En examen → Rejeté, motif obligatoire et visible par le candidat (RG-ADM-03)."""
        self._exiger(self.Statut.EN_EXAMEN, message="Seul un dossier en examen peut être rejeté.")
        self._changer(self.Statut.REJETE, motif=motif)

    def demander_complement(self, motif):
        """En examen → Complément demandé, motif obligatoire (RG-ADM-03)."""
        self._exiger(self.Statut.EN_EXAMEN, message="Seul un dossier en examen peut faire l'objet d'un complément.")
        self._changer(self.Statut.COMPLEMENT_DEMANDE, motif=motif)

    def valider(self):
        """En examen → Validé (F08, RG-ADM-04, RG-ADM-05), en une seule transaction.

        Crée la fiche étudiant et son matricule, passe le compte au rôle ÉTUDIANT et crée
        l'inscription proposée de niveau 1 en tronc commun pour l'année de la vague.
        """
        from scolarite.models import Etudiant, Inscription, prochain_matricule

        with transaction.atomic():
            # Verrou sur l'année : sérialise les validations, donc l'attribution des matricules.
            annee = AnneeAcademique.objects.select_for_update().get(pk=self.vague.annee_id)
            candidature = Candidature.objects.select_for_update().get(pk=self.pk)
            candidature._exiger(self.Statut.EN_EXAMEN, message="Seul un dossier en examen peut être validé.")
            # RG-ADM-04 : toutes les pièces obligatoires présentes et toutes les pièces conformes.
            pieces = list(candidature.pieces.all())
            if candidature.types_manquants() or any(p.avis != Piece.Avis.CONFORME for p in pieces):
                raise Conflit(
                    "Validation impossible : toutes les pièces obligatoires doivent être conformes.",
                    code="pieces_non_conformes",
                )
            utilisateur = candidature.utilisateur
            etudiant = Etudiant.objects.create(
                utilisateur=utilisateur,
                matricule=prochain_matricule(timezone.localdate().year),
                date_naissance=candidature.date_naissance,
            )
            utilisateur.role = Role.ETUDIANT
            utilisateur.save(update_fields=["role"])
            inscription = Inscription.proposer(
                etudiant, annee, niveau=1, specialite=Specialite.objects.get(code=Specialite.Code.TC)
            )
            candidature._changer(self.Statut.VALIDE, etudiant=etudiant)
        self.refresh_from_db()
        return etudiant, inscription


def chemin_piece(piece, nom_fichier):
    """Nom aléatoire : l'adresse d'un fichier ne se devine pas (MEDIA_ROOT/pieces/<candidature>/)."""
    return f"pieces/{piece.candidature_id}/{uuid.uuid4().hex}{Path(nom_fichier).suffix.lower()}"


class Piece(models.Model):
    class Avis(models.TextChoices):
        A_VERIFIER = "A_VERIFIER", "À vérifier"
        CONFORME = "CONFORME", "Conforme"
        NON_CONFORME = "NON_CONFORME", "Non conforme"

    candidature = models.ForeignKey(Candidature, on_delete=models.CASCADE, related_name="pieces")
    type = models.CharField(max_length=30)
    fichier = models.FileField(upload_to=chemin_piece)
    nom_original = models.CharField(max_length=255, blank=True)
    avis = models.CharField(max_length=12, choices=Avis.choices, default=Avis.A_VERIFIER)
    motif = models.TextField(blank=True)
    deposee_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "pièce"
        ordering = ["id"]
        constraints = [models.UniqueConstraint(fields=["candidature", "type"], name="une_piece_par_type")]

    def __str__(self):
        return f"{self.type} · {self.candidature}"
