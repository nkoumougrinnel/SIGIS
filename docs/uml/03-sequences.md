# Diagrammes de séquence

Trois échanges client-serveur de la démo.

## Connexion et appel protégé (JWT, 401, 403)

```mermaid
sequenceDiagram
  autonumber
  actor U as Utilisateur
  participant W as Client web ou Android
  participant API as API Django REST
  participant DB as PostgreSQL
  U->>W: e-mail ou matricule, mot de passe
  W->>API: POST /api/v1/auth/token/
  API->>DB: lire l'utilisateur, vérifier le hash
  alt identifiants corrects
    API-->>W: 200 jeton d'accès 30 min et jeton de rafraîchissement 1 jour
  else identifiants faux
    API-->>W: 401 Identifiants invalides
  end
  W->>API: GET /api/v1/notes/ avec Authorization Bearer
  API->>API: vérifier la signature et l'expiration du jeton
  alt jeton absent ou expiré
    API-->>W: 401 puis rafraîchissement ou reconnexion
  else rôle ou périmètre refusé
    API-->>W: 403 Accès refusé
  else autorisé
    API->>DB: lire les notes du périmètre seulement
    API-->>W: 200 JSON
  end
```

## Une note saisie sur le web, lue sur Android

```mermaid
sequenceDiagram
  autonumber
  actor T as Enseignant
  participant Web as Client web React
  participant API as API Django REST
  participant DB as PostgreSQL
  actor S as Scolarité
  actor E as Étudiant
  participant App as Client Android
  T->>Web: saisit les SN de sa classe
  Web->>API: PUT /api/v1/notes/ en brouillon
  API->>API: affectation EC, section, année, période de saisie ouverte, valeur 0 à 20
  API->>DB: enregistrer les notes BROUILLON
  API-->>Web: 200 ou 400 avec l'erreur par cellule
  T->>Web: Soumettre les notes de SN
  Web->>API: POST /api/v1/sections/id/notes/soumettre/
  API->>DB: statut SOUMISE, notes verrouillées pour l'enseignant
  S->>Web: Publier les notes de l'EC
  Web->>API: POST /api/v1/notes/publier/
  API->>DB: statut PUBLIEE
  E->>App: ouvre l'onglet Notes
  App->>API: GET /api/v1/etudiants/moi/resultats/
  API->>DB: lire les notes PUBLIEE de l'étudiant
  API->>API: calculer moyennes EC et UE, crédits, rattrapage
  API-->>App: 200 JSON
  App-->>E: la même note que sur le web
```

## Validation d'un dossier d'admission

```mermaid
sequenceDiagram
  autonumber
  actor S as Scolarité
  participant Web as Client web React
  participant API as API Django REST
  participant DB as PostgreSQL
  S->>Web: Valider le dossier
  Web->>API: POST /api/v1/candidatures/id/valider/
  API->>DB: lire la candidature et ses pièces
  alt une pièce non conforme ou statut non EN_EXAMEN
    API-->>Web: 409 Validation impossible avec la raison
  else toutes les pièces conformes
    rect rgb(230, 242, 242)
      Note over API,DB: une seule transaction
      API->>DB: candidature VALIDE
      API->>DB: rôle CANDIDAT devient ETUDIANT
      API->>DB: créer Etudiant et matricule 26T015 unique
      API->>DB: créer l'Inscription PROPOSEE et ses lignes d'EC
    end
    API-->>Web: 201 fiche étudiant et matricule
  end
```
