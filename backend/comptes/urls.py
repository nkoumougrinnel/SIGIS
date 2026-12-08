from django.urls import path
from rest_framework.routers import SimpleRouter
from rest_framework_simplejwt.views import TokenRefreshView

from . import views

routeur = SimpleRouter()
routeur.register("comptes", views.CompteViewSet, basename="compte")

urlpatterns = [
    path("auth/token/", views.ConnexionView.as_view(), name="connexion"),
    path("auth/token/refresh/", TokenRefreshView.as_view(), name="rafraichir-jeton"),
    path("auth/moi/", views.MoiView.as_view(), name="moi"),
    path("auth/mot-de-passe/", views.MotDePasseView.as_view(), name="mot-de-passe"),
    *routeur.urls,
]
