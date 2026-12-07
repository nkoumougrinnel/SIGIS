# CLAUDE.md — SIGIS

Instructions pour Claude Code. Lis ce fichier en entier avant toute tâche, puis les documents de `docs/` dont la tâche dépend.

## Le projet

SIGIS (Système Intégré de Gestion des Inscriptions et de la Scolarité) met en ligne l'admission, l'inscription, la saisie des notes et les relevés du cycle ITT de SUP'PTIC (Yaoundé). C'est un projet du cours d'architectures client-serveur : il doit montrer une **architecture 3-tiers**, un seul serveur API consommé par **plusieurs clients** (web React, Android Java, Postman) sur un **réseau local**.

- Équipe de 5 étudiants ; Germain supervise et valide le travail de Claude Code.
- Échéance : **mercredi 9 décembre 2026**, présentation et démo uniquement (pas de rapport).
- Toute l'interface et toute la documentation sont **en français**, au vouvoiement.

## Sources de vérité, par ordre de priorité

| Priorité | Document | Ce qu'il fixe |
|---|---|---|
| 1 | `docs/referentiel.md` | Périmètre (F01 à F24), rôles, règles métier (RG-…), paramètres, scénarios de démo |
| 2 | `docs/tests.md` | Cas de test T-CAL et T-AZ, à automatiser tels quels |
| 3 | `docs/uml/02-classes.md` | Modèle de données (modèles Django) |
| 4 | `docs/api.md` | Contrat d'API : chaque endpoint, rôles, corps, réponses, erreurs |
| 5 | `docs/uml/` (autres) | Séquences, états, calcul des résultats, déploiement |
| 6 | `docs/design-system/` | Tokens, composants, règles d'écriture et d'affichage |
| 7 | `docs/maquettes/` | Rendu attendu des écrans (captures + HTML statique) |
| — | `data/programmes_itt.json` | Programme officiel ITT : 12 programmes, 70 UE, 144 EC (seed) |

Règles d'or :

1. **N'invente aucune règle métier.** Si un cas n'est couvert par aucun document, ou si deux documents se contredisent, arrête-toi et pose la question. Le document de priorité supérieure l'emporte en attendant la réponse.
2. Cite la règle appliquée dans le code : `# RG-VAL-04` dans un commentaire ou une docstring, `F10` dans le nom de branche et le message de commit.
3. Ne change ni le référentiel, ni le contrat d'API, ni l'UML sans accord explicite. Si le code révèle un manque, propose la modification dans la PR.

Pièges déjà identifiés :

- Vocabulaire officiel : **UE** porte les crédits et la note de validation (« validée à » 10 ou 12) ; **EC** porte les composantes CC / TP / SN, leurs poids et sa note minimale. Jamais « module » ni « matière ».
- Il n'existe **pas** de renvoi d'une note soumise par la scolarité : cycle Brouillon → Soumise → Publiée, puis correction avec motif après publication seulement (RG-NOT-04, RG-NOT-06).
- Pas de choix d'UE pour l'étudiant ; les UE optionnelles du programme sont suivies par tous (RG-INS-03).
- Moyennes, crédits et décisions sont **calculés par le serveur**, jamais saisis ni envoyés par un client (RG-VAL-10).
- Toute valeur incertaine (notes minimales, note éliminatoire, seuils, durées) vit dans la table `Parametre` ou sur l'EC, jamais en dur dans le code.

## Pile technique

| Tier | Technologie |
|---|---|
| Données | PostgreSQL 16 |
| API | Python 3.12, Django 5, Django REST Framework, djangorestframework-simplejwt, drf-spectacular, django-filter, django-simple-history, ReportLab (PDF), pytest-django |
| Web | React 18 + Vite + TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, React Router, icônes Lucide |
| Mobile | Android Java (minSdk 24), Material 3, Retrofit + Gson |
| Déploiement | Docker Compose : `db` (PostgreSQL), `api` (Gunicorn), `web` (nginx qui sert le build React et relaie `/api`) ; volume `media` pour les pièces |

## Arborescence cible

```
backend/            Projet Django « sigis » et ses apps
  sigis/            settings (lus depuis l'environnement), urls, exception handler commun
  comptes/          Utilisateur, rôles, JWT, comptes du personnel (F01, F02)
  structure/        AnneeAcademique, Periode, Specialite, UE, EC, Composante, Parametre (F03, F17, F18)
  admission/        VagueAdmission, Candidature, Piece (F06, F07, F08, F19)
  scolarite/        Etudiant, Section, Affectation, Inscription, LigneInscription, import (F04, F05, F09, F20, F24)
  notes/            Note, CorrectionNote, saisie, soumission, publication (F10, F11, F12, F21)
  resultats/        calcul.py (fonctions pures), ResultatUE, clôture, relevé et attestation PDF (F13, F14, F22, F23)
  tableaux/         tableau de bord par rôle (F15)
web/                Client React (tous les rôles)
android/            Client Android (espace étudiant, F16)
docs/  data/        Sources de vérité (ne pas modifier sans accord)
docker-compose.yml  .env.example
```

## Conventions

**Backend**

- Noms des modèles et champs = ceux du diagramme de classes (français, snake_case pour les champs).
- Toutes les routes sous `/api/v1/`, exactement comme dans `docs/api.md`. `openapi.yaml` est généré par drf-spectacular et doit correspondre au contrat.
- Permissions : une classe DRF par rôle **et** un filtrage du queryset par périmètre (ses propres données pour candidat et étudiant, ses affectations pour l'enseignant). Le rôle seul ne suffit jamais.
- Erreurs : un exception handler commun renvoie toujours `{"code", "detail", "erreurs"}`. 409 pour une action impossible dans l'état actuel.
- Calculs dans `resultats/calcul.py` : fonctions pures, `Decimal`, arrondi à deux décimales `ROUND_HALF_UP` avant comparaison au seuil. Aucune requête SQL dans ces fonctions.
- Les transitions d'état (candidature, note, inscription, année) passent par des méthodes de modèle ou de service qui vérifient l'état de départ ; jamais un `PATCH` libre sur un champ `statut`.
- Matricule généré en transaction (`select_for_update`), format année sur 2 chiffres + lettre majuscule + 3 chiffres (ex. 26T015).
- Commande `python manage.py seed_demo` : charge `data/programmes_itt.json`, crée l'année 2026-2027, les sections, des comptes de démo par rôle et des notes cohérentes avec les maquettes. Idempotente.

**Web**

- Tokens de `docs/design-system/tokens.json` branchés en variables CSS (thème clair et sombre) ; aucune couleur ni taille en dur.
- Cadre : menu latéral (Tableau de bord en premier, « Mon compte » en bas), barre du haut (contexte à gauche ; bouton de thème, nom en forme courte, déconnexion à droite).
- Noms de personnes : forme complète `NOMS Prénoms` dans les listes et documents, forme courte `Prénom NOM` dans la barre du haut.
- URL de l'API lue depuis la configuration (`VITE_API_URL`, par défaut `/api/v1` derrière nginx).

**Android**

- Le projet Android est **créé par Android Studio**, pas par Claude Code : Germain le génère une fois (New Project → Empty Views Activity ; nom SIGIS ; package `cm.supptic.sigis` ; langage Java ; Minimum SDK API 24 ; emplacement `android/` à la racine du dépôt), le committe, puis Claude Code écrit le code dans `android/app/src/main/`. Ne pas modifier les versions de Gradle et du plugin Android choisies par Android Studio sans raison.
- Adresse du serveur modifiable depuis l'écran de connexion (jamais `localhost`) ; trafic HTTP en clair autorisé pour le réseau local de démo.
- Trois onglets : Notes, Documents, Profil. Pas d'inscription sur Android.

**Tests**

- Chaque cas de `docs/tests.md` devient un test nommé d'après sa référence : `test_T_CAL_03_compensation`, `test_T_AZ_04_tp_ne_saisit_pas_sn`.
- `pytest` doit passer avant toute PR.

## Commandes

```bash
docker compose up --build                           # lance db, api, web
docker compose exec api python manage.py migrate
docker compose exec api python manage.py seed_demo
docker compose exec api pytest
docker compose exec api python manage.py spectacular --file openapi.yaml
```

Démo sur le réseau local : le PC serveur expose le port 80 ; les autres appareils utilisent son adresse IP (ex. `http://192.168.1.20`). `ALLOWED_HOSTS` et CORS viennent de `.env`.

## Ordre de construction

Voir `docs/feuille-de-route.md`. Construis lot par lot ; un lot est terminé quand ses endpoints respectent `docs/api.md`, que ses tests passent et que ses écrans correspondent aux maquettes.

## Git

- `main` est protégée : une branche par fonctionnalité, nommée d'après le lot ou la fonctionnalité (`feat/F10-saisie-notes`), puis une PR.
- Messages de commit en français, au présent : `F10 : saisie des notes en brouillon`.
- Ne committe jamais `.env`, ni de données personnelles réelles.
