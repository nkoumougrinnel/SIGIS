"""Routes de SIGIS : tout est sous /api/v1/, exactement comme dans docs/api.md."""
from django.urls import include, path, re_path

from . import views

api_v1 = [
    path("sante/", views.sante, name="sante"),
    path("", include("comptes.urls")),
    path("", include("structure.urls")),
    path("", include("scolarite.urls")),
    path("", include("admission.urls")),
    path("", include("notes.urls")),
    path("", include("resultats.urls")),
    path("", include("tableaux.urls")),
]

urlpatterns = [
    path("api/v1/", include(api_v1)),
    # En dernier : les adresses inconnues finissant par « / » reçoivent un 404 JSON.
    # Sans « / » final, APPEND_SLASH redirige d'abord vers la forme avec « / ».
    re_path(r"^api/(?:.*/)?$", views.route_introuvable),
]

handler500 = "sigis.views.erreur_serveur"
