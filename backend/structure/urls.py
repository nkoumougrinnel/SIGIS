from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

routeur = SimpleRouter()
routeur.register("annees", views.AnneeViewSet, basename="annee")
routeur.register("specialites", views.SpecialiteViewSet, basename="specialite")
routeur.register("ues", views.UEViewSet, basename="ue")
routeur.register("ecs", views.ECViewSet, basename="ec")
routeur.register("periodes", views.PeriodeViewSet, basename="periode")

urlpatterns = [
    path("parametres/", views.ParametresView.as_view(), name="parametres"),
    *routeur.urls,
]
