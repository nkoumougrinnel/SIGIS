from rest_framework.routers import SimpleRouter

from . import views

routeur = SimpleRouter()
routeur.register("sections", views.SectionViewSet, basename="section")
routeur.register("affectations", views.AffectationViewSet, basename="affectation")

urlpatterns = routeur.urls
