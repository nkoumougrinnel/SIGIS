from django.urls import path

from . import views

urlpatterns = [
    path("annees/<int:pk>/cloture/apercu/", views.ApercuClotureView.as_view(), name="apercu-cloture"),
    path("annees/<int:pk>/cloturer/", views.CloturerView.as_view(), name="cloturer"),
]
