# Déploiement

Les trois tiers en conteneurs sur le PC serveur ; le téléphone joint le serveur par son IP, jamais par localhost.

```mermaid
flowchart LR
  subgraph LAN["Réseau Wi-Fi local de la démo"]
    direction LR
    subgraph Clients["Tier 1 · Présentation"]
      direction TB
      B["Navigateur sur un PC · client React"]
      P["Téléphone Android · client Java"]
      M["Postman ou curl · API seule"]
    end
    subgraph Serveur["PC serveur, IP 192.168.1.20 · Docker Compose"]
      direction LR
      N["Conteneur nginx · port 80 · sert React et relaie /api"]
      D["Conteneur api · Django REST et Gunicorn · port 8000 · Tier 2"]
      G[("Conteneur db · PostgreSQL 16 · port 5432 · Tier 3")]
      V[("Volume media · pièces et photos")]
    end
  end
  B -- "HTTP · pages et /api/v1 avec JWT" --> N
  P -- "HTTP JSON · http://192.168.1.20/api/v1" --> N
  M -- "HTTP JSON" --> N
  N -- "proxy /api" --> D
  D -- "SQL via l'ORM" --> G
  D -- "lit et écrit les fichiers" --> V
```
