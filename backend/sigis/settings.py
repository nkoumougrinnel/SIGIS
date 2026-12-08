"""Réglages du projet SIGIS.

Toutes les valeurs qui changent d'une machine à l'autre sont lues depuis
l'environnement (fichier .env chargé par Docker Compose, voir .env.example).
"""
import os
from datetime import timedelta
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent


def env(nom, defaut=None):
    """Lit une variable d'environnement ; sans valeur ni défaut, arrête le démarrage."""
    valeur = os.environ.get(nom, defaut)
    if valeur is None:
        raise ImproperlyConfigured(f"La variable d'environnement {nom} est requise.")
    return valeur


def env_bool(nom, defaut="0"):
    return env(nom, defaut).strip().lower() in {"1", "true", "oui", "yes", "on"}


def env_liste(nom, defaut=""):
    return [element.strip() for element in env(nom, defaut).split(",") if element.strip()]


DEBUG = env_bool("DJANGO_DEBUG", "0")
# En développement seulement, une clé par défaut évite de bloquer le premier lancement.
SECRET_KEY = env("DJANGO_SECRET_KEY", "dev-seulement-ne-pas-utiliser" if DEBUG else None)
ALLOWED_HOSTS = env_liste("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1")

INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Bibliothèques
    "rest_framework",
    "rest_framework_simplejwt",
    "drf_spectacular",
    "django_filters",
    "simple_history",
    "corsheaders",
    # Apps SIGIS (voir CLAUDE.md, « Arborescence cible »)
    "comptes",
    "structure",
    "admission",
    "scolarite",
    "notes",
    "resultats",
    "tableaux",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "simple_history.middleware.HistoryRequestMiddleware",
]

ROOT_URLCONF = "sigis.urls"
WSGI_APPLICATION = "sigis.wsgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

# Base de données : PostgreSQL dès que POSTGRES_DB est défini (cas de Docker
# Compose). Sans lui, SQLite permet de lancer pytest hors conteneur.
if os.environ.get("POSTGRES_DB"):
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": env("POSTGRES_DB"),
            "USER": env("POSTGRES_USER"),
            "PASSWORD": env("POSTGRES_PASSWORD"),
            "HOST": env("POSTGRES_HOST", "db"),
            "PORT": env("POSTGRES_PORT", "5432"),
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# F01 : utilisateur propre à SIGIS (docs/uml/02-classes.md), identifié par son e-mail.
AUTH_USER_MODEL = "comptes.Utilisateur"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 8}},
]

LANGUAGE_CODE = "fr"
TIME_ZONE = "Africa/Douala"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

# Pièces des candidatures et photos : volume Docker « media ».
MEDIA_URL = "media/"
MEDIA_ROOT = Path(env("DJANGO_MEDIA_ROOT", str(BASE_DIR / "media")))

# Derrière nginx : l'hôte et le schéma d'origine sont transmis par le proxy.
USE_X_FORWARDED_HOST = True
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# CORS : utile au serveur de développement Vite (port 5173). Derrière nginx,
# le web et l'API partagent la même origine ; Android et Postman n'en ont pas besoin.
CORS_ALLOWED_ORIGINS = env_liste("CORS_ALLOWED_ORIGINS")

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    # Fermé par défaut : chaque vue publique le déclare explicitement.
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    "DEFAULT_RENDERER_CLASSES": [
        "rest_framework.renderers.JSONRenderer",
    ],
    "DEFAULT_FILTER_BACKENDS": [
        "django_filters.rest_framework.DjangoFilterBackend",
    ],
    # docs/api.md : ?page=, 20 par page, {count, next, previous, results}.
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
    "SEARCH_PARAM": "q",
    # docs/api.md : notes et moyennes en nombres (13.75), pas en chaînes.
    "COERCE_DECIMAL_TO_STRING": False,
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    # docs/api.md : toutes les erreurs au format {code, detail, erreurs}.
    "EXCEPTION_HANDLER": "sigis.exceptions.gestionnaire_exceptions",
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=int(env("JWT_ACCESS_MINUTES", "30"))),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=int(env("JWT_REFRESH_DAYS", "1"))),
    "AUTH_HEADER_TYPES": ("Bearer",),
}

SPECTACULAR_SETTINGS = {
    "TITLE": "API SIGIS",
    "DESCRIPTION": "Système intégré de gestion des inscriptions et de la scolarité (SUP'PTIC, cycle ITT).",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "ENUM_NAME_OVERRIDES": {
        "RoleEnum": "comptes.models.Role",
        "RolePersonnelEnum": "comptes.models.CHOIX_ROLES_PERSONNEL",
        "TypePeriodeEnum": "structure.models.Periode.Type",
        "TypeComposanteEnum": "structure.models.Composante.Type",
        "TypeSectionEnum": "scolarite.models.Section.Type",
        "CodeSpecialiteEnum": "structure.models.Specialite.Code",
        "StatutAnneeEnum": "structure.models.AnneeAcademique.Statut",
        "StatutCandidatureEnum": "admission.models.Candidature.Statut",
        "AvisPieceEnum": "admission.models.Piece.Avis",
        "StatutInscriptionEnum": "scolarite.models.Inscription.Statut",
        "StatutNoteEnum": "notes.models.Note.Statut",
        "TypeNoteEnum": "notes.models.Note.Type",
    },
}

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "INFO"},
}
