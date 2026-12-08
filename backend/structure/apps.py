"""Année, périodes, spécialités, UE, EC, composantes et paramètres (F03, F17, F18)."""

from django.apps import AppConfig


class StructureConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "structure"
    verbose_name = "Structure pédagogique"
