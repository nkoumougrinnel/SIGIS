"""Point d'entrée ASGI (non utilisé en démo, fourni par convention)."""
import os

from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "sigis.settings")

application = get_asgi_application()
