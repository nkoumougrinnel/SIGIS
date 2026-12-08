"""Vagues d'admission, candidatures et pièces (F06, F07, F08, F19)."""

from django.apps import AppConfig


class AdmissionConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "admission"
    verbose_name = "Admission"
