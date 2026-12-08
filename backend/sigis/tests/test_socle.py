"""Lot 0 · Socle : santé du serveur et format commun des erreurs."""
import pytest
from django.http import Http404
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import NotAuthenticated, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.test import APIClient, APIRequestFactory

from sigis.exceptions import Conflit

CLES_ERREUR = {"code", "detail", "erreurs"}


@pytest.fixture
def client():
    return APIClient()


# --- GET /api/v1/sante/ ---------------------------------------------------


def test_sante_repond_ok_sans_jeton(client):
    reponse = client.get("/api/v1/sante/")

    assert reponse.status_code == 200
    assert reponse.json() == {"statut": "ok"}


def test_sante_ignore_un_jeton_invalide(client):
    """Route publique : un en-tête Authorization faux ne doit pas la casser."""
    reponse = client.get("/api/v1/sante/", HTTP_AUTHORIZATION="Bearer faux")

    assert reponse.status_code == 200


def test_sante_refuse_post(client):
    reponse = client.post("/api/v1/sante/")

    assert reponse.status_code == 405
    assert set(reponse.json()) == CLES_ERREUR
    assert reponse.json()["code"] == "method_not_allowed"


# --- Format {code, detail, erreurs} ---------------------------------------


class _Serializer(serializers.Serializer):
    note = serializers.DecimalField(max_digits=4, decimal_places=2, min_value=0, max_value=20)


def _appeler(fonction, permission=AllowAny):
    vue = api_view(["GET"])(permission_classes([permission])(fonction))
    return vue(APIRequestFactory().get("/")).data


def test_erreur_de_validation_par_champ():
    def vue(request):
        _Serializer(data={"note": "25"}).is_valid(raise_exception=True)

    donnees = _appeler(vue)

    assert set(donnees) == CLES_ERREUR
    assert donnees["code"] == "donnees_invalides"
    assert list(donnees["erreurs"]) == ["note"]


def test_erreur_de_validation_imbriquee_aplatie():
    def vue(request):
        raise ValidationError({"notes": [{}, {"valeur": ["La note doit être comprise entre 0 et 20."]}]}, code="notes_invalides")

    donnees = _appeler(vue)

    assert donnees["erreurs"] == {"notes[1].valeur": ["La note doit être comprise entre 0 et 20."]}


def test_erreur_de_validation_avec_code_et_message():
    def vue(request):
        raise ValidationError("Code d'accès invalide ou admission fermée.", code="code_acces_invalide")

    donnees = _appeler(vue)

    assert donnees["code"] == "code_acces_invalide"
    assert donnees["detail"] == "Code d'accès invalide ou admission fermée."


def test_conflit_renvoie_409():
    def vue(request):
        raise Conflit("Le dossier n'est pas soumis.", code="dossier_non_soumis")

    vue_drf = api_view(["GET"])(permission_classes([AllowAny])(vue))
    reponse = vue_drf(APIRequestFactory().get("/"))

    assert reponse.status_code == 409
    assert reponse.data == {"code": "dossier_non_soumis", "detail": "Le dossier n'est pas soumis.", "erreurs": {}}


def test_404_de_django_au_format_commun():
    def vue(request):
        raise Http404

    donnees = _appeler(vue)

    assert set(donnees) == CLES_ERREUR
    assert donnees["code"] == "not_found"


def test_401_sans_jeton_sur_une_route_protegee():
    def vue(request):
        raise AssertionError("ne doit pas être atteint")

    vue_drf = api_view(["GET"])(permission_classes([IsAuthenticated])(vue))
    reponse = vue_drf(APIRequestFactory().get("/"))

    assert reponse.status_code == 401
    assert reponse.data["code"] == NotAuthenticated.default_code
    assert reponse.data["erreurs"] == {}


def test_erreur_inattendue_renvoie_500_sans_detail_technique():
    def vue(request):
        raise RuntimeError("secret interne")

    vue_drf = api_view(["GET"])(permission_classes([AllowAny])(vue))
    reponse = vue_drf(APIRequestFactory().get("/"))

    assert reponse.status_code == 500
    assert reponse.data["code"] == "erreur_serveur"
    assert "secret" not in reponse.data["detail"]


def test_route_api_inconnue_renvoie_404_au_format_commun(client):
    reponse = client.get("/api/v1/inexistant/")

    assert reponse.status_code == 404
    assert reponse["Content-Type"] == "application/json"
    assert reponse.json()["code"] == "not_found"
    assert set(reponse.json()) == CLES_ERREUR
