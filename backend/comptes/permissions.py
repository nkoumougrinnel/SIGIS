"""Une permission DRF par rôle (CLAUDE.md, « Permissions »).

Le rôle seul ne suffit jamais : chaque vue filtre aussi son queryset par périmètre.
Combiner avec « | » quand plusieurs rôles ont accès : ``EstScolarite | EstAdmin``.
"""
from rest_framework.permissions import BasePermission

from .models import Role


class _ARole(BasePermission):
    role = None
    message = "Votre rôle ne vous permet pas cette action."

    def has_permission(self, request, view):
        utilisateur = request.user
        return bool(utilisateur and utilisateur.is_authenticated and utilisateur.role == self.role)


class EstCandidat(_ARole):
    role = Role.CANDIDAT


class EstEtudiant(_ARole):
    role = Role.ETUDIANT


class EstEnseignant(_ARole):
    role = Role.ENSEIGNANT


class EstScolarite(_ARole):
    role = Role.SCOLARITE


class EstAdmin(_ARole):
    role = Role.ADMIN
