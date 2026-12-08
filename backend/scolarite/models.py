"""Sections et affectations (F04, F05). Etudiant, Inscription et LigneInscription viennent au lot 3 et 4.

Champs : docs/uml/02-classes.md.
"""
from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from structure.models import EC, AnneeAcademique, Specialite


class Section(models.Model):
    """Classe (CM, TD, CC, SN) ou groupe de TP d'un niveau, pour une année (référentiel, partie 4)."""

    class Type(models.TextChoices):
        CLASSE = "CLASSE", "Classe"
        GROUPE_TP = "GROUPE_TP", "Groupe de TP"

    annee = models.ForeignKey(AnneeAcademique, on_delete=models.PROTECT, related_name="sections")
    specialite = models.ForeignKey(Specialite, on_delete=models.PROTECT, related_name="sections")
    niveau = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(3)])
    type = models.CharField(max_length=9, choices=Type.choices)
    nom = models.CharField(max_length=50)

    class Meta:
        verbose_name = "section"
        ordering = ["annee_id", "niveau", "specialite_id", "type", "nom"]
        constraints = [
            models.UniqueConstraint(
                fields=["annee", "niveau", "specialite", "type", "nom"], name="section_unique_par_annee"
            )
        ]

    def __str__(self):
        return self.libelle

    @property
    def libelle(self):
        """Ex. « ITT1 · A » (docs/api.md, GET /affectations/moi/)."""
        return f"ITT{self.niveau} · {self.nom}"


class Affectation(models.Model):
    """Enseignant + EC + intervention + section (+ année, portée par la section). RG-NOT-03."""

    class Intervention(models.TextChoices):
        CLASSE = "CLASSE", "Titulaire (CM, TD, CC, SN)"
        TP = "TP", "Encadrant de TP"

    enseignant = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="affectations")
    ec = models.ForeignKey(EC, on_delete=models.PROTECT, related_name="affectations")
    section = models.ForeignKey(Section, on_delete=models.PROTECT, related_name="affectations")
    intervention = models.CharField(max_length=6, choices=Intervention.choices)

    class Meta:
        verbose_name = "affectation"
        ordering = ["section__niveau", "ec__code", "section__type", "section__nom"]
        # docs/uml/02-classes.md : un seul titulaire par EC et par section.
        constraints = [models.UniqueConstraint(fields=["ec", "section"], name="un_titulaire_par_ec_et_section")]

    def __str__(self):
        return f"{self.ec.code} · {self.section} · {self.enseignant}"
