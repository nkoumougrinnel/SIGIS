"""Résultats figés à la clôture (F22, RG-VAL-09). Champs : docs/uml/02-classes.md."""
from django.db import models

from scolarite.models import Inscription
from structure.models import UE


class ResultatUE(models.Model):
    """Résultat d'une UE pour une inscription, écrit une seule fois à la clôture de l'année.

    Avant la clôture, tout est calculé à la demande (RG-VAL-10) ; ensuite, ce résultat fait foi.
    """

    inscription = models.ForeignKey(Inscription, on_delete=models.PROTECT, related_name="resultats_ue")
    ue = models.ForeignKey(UE, on_delete=models.PROTECT, related_name="resultats")
    moyenne = models.DecimalField(max_digits=4, decimal_places=2, null=True, blank=True)
    validee = models.BooleanField()
    credits_acquis = models.PositiveSmallIntegerField()

    class Meta:
        verbose_name = "résultat d'UE"
        verbose_name_plural = "résultats d'UE"
        ordering = ["inscription_id", "ue__semestre", "ue__code"]
        constraints = [models.UniqueConstraint(fields=["inscription", "ue"], name="un_resultat_par_ue")]

    def __str__(self):
        return f"{self.inscription} · {self.ue.code} · {self.moyenne}"
