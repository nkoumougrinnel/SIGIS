"""Format commun des erreurs de l'API.

docs/api.md, « Conventions » : toute erreur renvoie
``{"code": "...", "detail": "...", "erreurs": {"champ": ["message"]}}``.
``erreurs`` est vide quand l'erreur ne porte sur aucun champ.
"""
import logging

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from django.http import Http404
from rest_framework import status
from rest_framework.exceptions import APIException, NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)

CHAMP_GENERAL = "non_field_errors"


class Conflit(APIException):
    """409 : action impossible dans l'état actuel (docs/api.md, « Codes »)."""

    status_code = status.HTTP_409_CONFLICT
    default_code = "conflit"
    default_detail = "Cette action est impossible dans l'état actuel."


class DonneesInvalides(ValidationError):
    """400 avec erreurs par champ ET un code et un message globaux choisis par l'appelant.

    Ex. docs/api.md, PUT /affectations/{id}/notes/ : ``{"code": "notes_invalides", "detail": ..., "erreurs": {...}}``.
    """

    def __init__(self, erreurs, detail="Certaines données sont invalides.", code="donnees_invalides"):
        super().__init__(erreurs)
        self.code_global = code
        self.message_global = detail


def _aplatir(erreurs, prefixe=""):
    """Transforme les erreurs imbriquées de DRF en ``{"chemin.du[0].champ": [messages]}``."""
    resultat = {}
    if isinstance(erreurs, dict):
        for cle, valeur in erreurs.items():
            chemin = f"{prefixe}.{cle}" if prefixe else str(cle)
            resultat.update(_aplatir(valeur, chemin))
    elif isinstance(erreurs, list):
        if all(not isinstance(e, (dict, list)) for e in erreurs):
            if erreurs:
                resultat[prefixe or CHAMP_GENERAL] = [str(e) for e in erreurs]
        else:
            for index, valeur in enumerate(erreurs):
                resultat.update(_aplatir(valeur, f"{prefixe}[{index}]"))
    else:
        resultat[prefixe or CHAMP_GENERAL] = [str(erreurs)]
    return resultat


def _code_validation(exc):
    """Code d'une ValidationError : celui donné par le code appelant s'il est unique."""
    codes = exc.get_codes()
    if isinstance(codes, list) and len(codes) == 1 and isinstance(codes[0], str):
        codes = codes[0]
    if isinstance(codes, str) and codes != "invalid":
        return codes
    return "donnees_invalides"


def gestionnaire_exceptions(exc, context):
    """Exception handler DRF : impose le format {code, detail, erreurs}."""
    # Mêmes conversions que DRF, pour connaître le code de l'exception d'origine.
    if isinstance(exc, Http404):
        exc = NotFound()
    elif isinstance(exc, DjangoPermissionDenied):
        exc = PermissionDenied()

    response = exception_handler(exc, context)

    if response is None:
        # Erreur non prévue : on la journalise et on ne divulgue rien.
        logger.exception("Erreur non gérée dans %s", context.get("view"), exc_info=exc)
        return Response(
            {
                "code": "erreur_serveur",
                "detail": "Une erreur inattendue s'est produite. Réessayez plus tard.",
                "erreurs": {},
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    if isinstance(exc, DonneesInvalides):
        response.data = {"code": exc.code_global, "detail": exc.message_global, "erreurs": _aplatir(exc.detail)}
        return response

    if isinstance(exc, ValidationError):
        # Une ValidationError levée avec un seul message, sans champ, garde ce message.
        if isinstance(exc.detail, list) and len(exc.detail) == 1 and not isinstance(exc.detail[0], (dict, list)):
            detail = str(exc.detail[0])
        else:
            detail = "Certaines données sont invalides."
        response.data = {"code": _code_validation(exc), "detail": detail, "erreurs": _aplatir(exc.detail)}
        return response

    codes = exc.get_codes()
    detail = exc.detail
    if isinstance(detail, dict):
        # simplejwt (jeton invalide ou expiré) : {"detail": ..., "code": ..., "messages": [...]}.
        codes = detail.get("code", codes)
        detail = detail.get("detail", exc.default_detail)
    response.data = {
        "code": str(codes) if isinstance(codes, str) else exc.default_code,
        "detail": str(detail),
        "erreurs": {},
    }
    return response
