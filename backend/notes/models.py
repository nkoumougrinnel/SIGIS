"""Notes et corrections (F10, F11, F12). Champs : docs/uml/02-classes.md.

Cycle (RG-NOT-04, docs/uml/04-etats.md) : Brouillon → Soumise (enseignant) → Publiée
(scolarité), puis correction avec motif après publication seulement (RG-NOT-06).
Il n'existe pas de renvoi d'une note soumise.
"""
from decimal import Decimal

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone

from sigis.exceptions import Conflit
from scolarite.models import LigneInscription

NOTE_MIN, NOTE_MAX = Decimal("0"), Decimal("20")


class Note(models.Model):
    class Type(models.TextChoices):
        CC = "CC", "Contrôle continu"
        TP = "TP", "Travaux pratiques"
        SN = "SN", "Session normale"
        RATTRAPAGE = "RATTRAPAGE", "Rattrapage"
        NOTE = "NOTE", "Note unique"

    class Statut(models.TextChoices):
        BROUILLON = "BROUILLON", "Brouillon"
        SOUMISE = "SOUMISE", "Soumise"
        PUBLIEE = "PUBLIEE", "Publiée"

    ligne = models.ForeignKey(LigneInscription, on_delete=models.PROTECT, related_name="notes")
    type = models.CharField(max_length=10, choices=Type.choices)
    # RG-NOT-01 : 0 à 20, deux décimales au plus ; None si non saisie ; ABS reste distinct d'un 0.
    valeur = models.DecimalField(
        max_digits=4,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(NOTE_MIN), MaxValueValidator(NOTE_MAX)],
    )
    absent = models.BooleanField(default=False)
    statut = models.CharField(max_length=9, choices=Statut.choices, default=Statut.BROUILLON)
    saisie_par = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True, related_name="notes_saisies"
    )
    modifiee_le = models.DateTimeField(auto_now=True)
    soumise_le = models.DateTimeField(null=True, blank=True)
    publiee_le = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "note"
        ordering = ["ligne_id", "type"]
        # docs/uml/02-classes.md : une note par ligne d'inscription et par type.
        constraints = [models.UniqueConstraint(fields=["ligne", "type"], name="une_note_par_ligne_et_type")]

    def __str__(self):
        return f"{self.ligne} {self.type} {self.affichage}"

    @property
    def saisie(self):
        return self.absent or self.valeur is not None

    @property
    def affichage(self):
        return "ABS" if self.absent else ("—" if self.valeur is None else str(self.valeur))

    def soumettre(self):
        """Brouillon → Soumise (enseignant). La note est ensuite verrouillée pour lui (RG-NOT-04)."""
        if self.statut != self.Statut.BROUILLON:
            raise Conflit("Ces notes ont déjà été soumises.", code="notes_deja_soumises")
        self.statut = self.Statut.SOUMISE
        self.soumise_le = timezone.now()
        self.save(update_fields=["statut", "soumise_le", "modifiee_le"])

    def publier(self):
        """Soumise → Publiée (scolarité)."""
        if self.statut != self.Statut.SOUMISE:
            raise Conflit("Seules des notes soumises peuvent être publiées.", code="composante_non_soumise")
        self.statut = self.Statut.PUBLIEE
        self.publiee_le = timezone.now()
        self.save(update_fields=["statut", "publiee_le", "modifiee_le"])

    def corriger(self, valeur, absent, motif, auteur):
        """Publiée → Publiée avec trace (RG-NOT-06) : ancienne et nouvelle valeur, motif, auteur, date."""
        if self.statut != self.Statut.PUBLIEE:
            raise Conflit("Seule une note publiée peut être corrigée.", code="note_non_publiee")
        correction = CorrectionNote.objects.create(
            note=self,
            ancienne_valeur=self.valeur,
            ancien_absent=self.absent,
            nouvelle_valeur=None if absent else valeur,
            nouvel_absent=absent,
            motif=motif,
            auteur=auteur,
        )
        self.valeur = None if absent else valeur
        self.absent = absent
        self.save(update_fields=["valeur", "absent", "modifiee_le"])
        return correction


class CorrectionNote(models.Model):
    """Trace d'une correction après publication (RG-NOT-06)."""

    note = models.ForeignKey(Note, on_delete=models.PROTECT, related_name="corrections")
    ancienne_valeur = models.DecimalField(max_digits=4, decimal_places=2, null=True, blank=True)
    nouvelle_valeur = models.DecimalField(max_digits=4, decimal_places=2, null=True, blank=True)
    # ABS n'est pas une valeur : on garde aussi l'absence avant et après (RG-NOT-01).
    ancien_absent = models.BooleanField(default=False)
    nouvel_absent = models.BooleanField(default=False)
    motif = models.TextField()
    auteur = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="corrections_notes")
    le = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "correction de note"
        ordering = ["-le", "-id"]

    def __str__(self):
        return f"Correction de {self.note} le {self.le:%d/%m/%Y}"
