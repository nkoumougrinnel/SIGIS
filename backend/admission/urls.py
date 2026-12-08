from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

routeur = SimpleRouter()
routeur.register("candidatures", views.CandidatureViewSet, basename="candidature")

urlpatterns = [
    path("admission/vague/", views.VaguePubliqueView.as_view(), name="vague"),
    path("admission/vague/code/", views.VagueCodeView.as_view(), name="vague-code"),
    path("admission/vague/code/regenerer/", views.RegenererCodeView.as_view(), name="vague-code-regenerer"),
    path("admission/comptes/", views.CreationCompteCandidatView.as_view(), name="compte-candidat"),
    path("candidatures/moi/", views.MaCandidatureView.as_view(), name="ma-candidature"),
    path("candidatures/moi/pieces/", views.MesPiecesView.as_view(), name="mes-pieces"),
    path("candidatures/moi/pieces/<int:pk>/", views.MaPieceView.as_view(), name="ma-piece"),
    path("candidatures/moi/soumettre/", views.SoumettreView.as_view(), name="soumettre"),
    path("pieces/<int:pk>/fichier/", views.FichierPieceView.as_view(), name="piece-fichier"),
    *routeur.urls,
]
