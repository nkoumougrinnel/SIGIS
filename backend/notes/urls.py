from django.urls import path

from . import views

urlpatterns = [
    path("affectations/<int:pk>/notes/", views.FeuilleNotesView.as_view(), name="feuille-notes"),
    path("affectations/<int:pk>/notes/soumettre/", views.SoumettreNotesView.as_view(), name="soumettre-notes"),
    path("notes/a-publier/", views.NotesAPublierView.as_view(), name="notes-a-publier"),
    path("notes/publier/", views.PublierView.as_view(), name="publier-notes"),
    path("notes/<int:pk>/corriger/", views.CorrigerNoteView.as_view(), name="corriger-note"),
    path("notes/<int:pk>/historique/", views.HistoriqueNoteView.as_view(), name="historique-note"),
]
