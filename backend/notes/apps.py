"""Saisie, soumission, publication et correction des notes (F10, F11, F12, F21)."""

from django.apps import AppConfig


class NotesConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "notes"
    verbose_name = "Notes"
