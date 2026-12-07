# Feuille de route de construction

Les numéros F sont des identifiants, pas un ordre. L'ordre ci-dessous suit les dépendances : chaque lot s'appuie sur le précédent. Un lot est terminé quand ses endpoints respectent `api.md`, que ses tests (`tests.md`) passent et que ses écrans correspondent aux maquettes.

| Lot | Contenu | Fonctionnalités | Prêt quand |
|---|---|---|---|
| 0 · Socle | Docker Compose (db, api, web), projet Django, settings par variables d'environnement, exception handler commun, squelettes React et Android, cadre d'application web (menu, barre du haut, thèmes) | — | `docker compose up` sert la page web et `GET /api/v1/sante/` |
| 1 · Comptes | Utilisateur et rôles, JWT, mot de passe, comptes du personnel | F01, F02 | Connexion depuis le web, Postman et Android ; T-AZ-08, T-AZ-09 |
| 2 · Structure | Année, périodes, spécialités, UE, EC, composantes, paramètres, sections, affectations ; `seed_demo` charge le programme officiel | F17, F18, F03, F04, F05 | Écrans admin Structure, Affectations, Année ; programme S1 visible |
| 3 · Admission | Code d'accès, compte candidat, dossier et pièces, examen, validation (étudiant + matricule + inscription proposée), import, dossier étudiant | F19, F06, F07, F08, F20, F24 | Scénario 1 jusqu'à la validation ; T-AZ-07, T-AZ-10, T-CAL-13 |
| 4 · Notes et calcul | Inscription et confirmation, saisie, soumission, publication, correction, calcul des moyennes et crédits | F09, F10, F11, F12, F13 | Scénarios 4 et 5 ; T-CAL-01 à 09 et 12 ; T-AZ-01 à 06, 12 |
| 5 · Rattrapage et clôture | Session de rattrapage, clôture de l'année, décisions, inscriptions N+1 avec dettes | F21, F22 | Scénarios 6 et 7 ; T-CAL-10, 11 ; T-AZ-11, 13 |
| 6 · Restitution | Résultats étudiant, relevé et attestation PDF, tableaux de bord | F14, F23, F15 | Scénario 1 complet |
| Android | Connexion (adresse du serveur), Mes notes, Mes documents, Profil | F16 | Scénario 2 : une note publiée sur le web apparaît sur le téléphone |

En parallèle : le client Android peut démarrer dès le lot 1 avec des réponses simulées conformes à `api.md`, puis se brancher sur l'API réelle après le lot 4.

## Scénarios de démo (référentiel, partie 9)

1. Parcours complet candidat → étudiant → notes → relevé.
2. Multi-clients : note publiée sur le web, visible sur Android.
3. API seule avec Postman : 401 sans jeton, 403 avec le mauvais rôle.
4. Enseignant de TP limité à son groupe et à sa composante.
5. Compensation dans une UE.
6. Rattrapage limité aux EC sous leur note minimale.
7. Clôture : passage avec dette.
