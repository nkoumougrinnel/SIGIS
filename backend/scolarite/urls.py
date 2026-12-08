from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

routeur = SimpleRouter()
routeur.register("sections", views.SectionViewSet, basename="section")
routeur.register("affectations", views.AffectationViewSet, basename="affectation")
routeur.register("etudiants", views.EtudiantViewSet, basename="etudiant")
routeur.register("inscriptions", views.InscriptionViewSet, basename="inscription")

urlpatterns = [
    path("inscriptions/moi/courante/", views.MonInscriptionView.as_view(), name="mon-inscription"),
    path("inscriptions/moi/courante/confirmer/", views.ConfirmerMonInscriptionView.as_view(), name="confirmer-inscription"),
    *routeur.urls,
]
