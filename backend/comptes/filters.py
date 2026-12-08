import django_filters

from .models import CHOIX_ROLES_PERSONNEL, Utilisateur


class CompteFilter(django_filters.FilterSet):
    """?role=ENSEIGNANT (docs/api.md, GET /comptes/). La recherche ?q= passe par SearchFilter."""

    role = django_filters.ChoiceFilter(choices=CHOIX_ROLES_PERSONNEL)

    class Meta:
        model = Utilisateur
        fields = ["role", "actif"]
