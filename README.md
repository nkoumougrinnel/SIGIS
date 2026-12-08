# SIGIS

**Système Intégré de Gestion des Inscriptions et de la Scolarité** — projet du cours d'architectures client-serveur, ITT, SUP'PTIC Yaoundé.

SIGIS met en ligne le parcours admission → inscription → notes → relevé du cycle ITT. Il illustre une architecture **3-tiers** : une API Django REST unique, une base PostgreSQL, et plusieurs clients (web React, application Android, Postman) sur un réseau local.

```
Clients (React, Android, Postman)  →  API Django REST (/api/v1, JWT)  →  PostgreSQL
```

## Démarrer

```bash
cp .env.example .env
docker compose up --build
docker compose exec api python manage.py migrate
docker compose exec api python manage.py createsuperuser   # premier administrateur
docker compose exec api python manage.py seed_demo         # données de démo (lot 2)
```

Puis ouvrir `http://<adresse IP du PC serveur>` depuis n'importe quel appareil du même Wi-Fi.

> Le code est en cours de construction : voir [docs/feuille-de-route.md](docs/feuille-de-route.md).

## Documentation

Tout ce qui fait foi est dans [docs/](docs/README.md) : référentiel, cas de test, contrat d'API, UML, système de design et maquettes. Les consignes pour Claude Code sont dans [CLAUDE.md](CLAUDE.md).

## Équipe

Projet de 5 étudiants de l'ITT, SUP'PTIC, 2026-2027.
