"""Utilisateurs, rôles, JWT et comptes du personnel (F01, F02)."""

from django.apps import AppConfig


class ComptesConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "comptes"
    verbose_name = "Comptes"
