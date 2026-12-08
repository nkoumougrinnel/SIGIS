"""Étudiants, sections, affectations et inscriptions (F04, F05, F09, F20, F24)."""

from django.apps import AppConfig


class ScolariteConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "scolarite"
    verbose_name = "Scolarité"
