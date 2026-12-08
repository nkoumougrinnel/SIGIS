from django.urls import path

from . import views

urlpatterns = [path("tableau-de-bord/", views.TableauDeBordView.as_view(), name="tableau-de-bord")]
