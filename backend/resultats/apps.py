"""Calcul des résultats, clôture, relevé et attestation (F13, F14, F22, F23)."""

from django.apps import AppConfig


class ResultatsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "resultats"
    verbose_name = "Résultats"
