from django.urls import path

from . import views

urlpatterns = [
    path("annees/<int:pk>/cloture/apercu/", views.ApercuClotureView.as_view(), name="apercu-cloture"),
    path("annees/<int:pk>/cloturer/", views.CloturerView.as_view(), name="cloturer"),
    path("etudiants/moi/resultats/", views.MesResultatsView.as_view(), name="mes-resultats"),
    path("etudiants/moi/releve/", views.MonReleveView.as_view(), name="mon-releve"),
    path("etudiants/moi/attestation/", views.MonAttestationView.as_view(), name="mon-attestation"),
    path("etudiants/<int:pk>/resultats/", views.ResultatsEtudiantView.as_view(), name="resultats-etudiant"),
]
