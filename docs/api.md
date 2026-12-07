# Contrat d'API — SIGIS v1.0

> Source : [contrat sur claude.ai](https://claude.ai/artifact/TRHtPKjenfAi8qXke9ckfF). Le code doit le respecter ; `openapi.yaml` généré par drf-spectacular doit lui correspondre.

## Conventions

- Base : `/api/v1` · JSON · champs en snake_case · dates ISO 8601.
- Authentification : `Authorization: Bearer <access>` (JWT, accès 30 min, rafraîchissement 1 jour). Sans jeton ou jeton expiré : 401. Rôle ou périmètre refusé : 403.
- Périmètre vérifié à chaque requête : ses propres données pour candidat et étudiant, ses affectations pour l'enseignant.
- Erreurs : `{"code": "...", "detail": "...", "erreurs": {"champ": ["message"]}}`.
- Codes : 200 lecture ou mise à jour, 201 création, 204 sans contenu, 400 données invalides, 404 introuvable, 409 action impossible dans l'état actuel.
- Pagination : `?page=`, 20 par page, `{count, next, previous, results}`. Recherche `?q=`.
- Notes en nombres (`13.75`), `null` si non saisie, `absent: true` pour ABS.
- Moyennes, crédits et décisions : toujours calculés par le serveur (RG-VAL-10).

Rôles : Public (sans jeton), Candidat, Étudiant, Enseignant, Scolarité, Admin, Tous (tout utilisateur connecté).

## Authentification et compte

Connexion de tous les clients, mot de passe (F01).

### `POST /api/v1/auth/token/`

Se connecter — **Public** · F01

- Corps ou paramètres : identifiant (e-mail ou matricule), mot_de_passe
- Réponse : 200 access, refresh, utilisateur
- Erreurs : 401 identifiants invalides

Requête :

```json
{
  "identifiant": "25T014",
  "mot_de_passe": "••••••••"
}
```

Réponse :

```json
{
  "access": "eyJhbGciOi…",
  "refresh": "eyJhbGciOi…",
  "utilisateur": {
    "id": 41,
    "role": "ETUDIANT",
    "nom_court": "Aïcha MBARGA",
    "mdp_provisoire": false
  }
}
```

### `POST /api/v1/auth/token/refresh/`

Renouveler le jeton d'accès — **Public** · F01

- Corps ou paramètres : refresh
- Réponse : 200 access
- Erreurs : 401 jeton de rafraîchissement expiré

### `GET /api/v1/auth/moi/`

Mon compte — **Tous** · F01

- Réponse : 200 identité, rôle, mdp_provisoire

### `POST /api/v1/auth/mot-de-passe/`

Changer son mot de passe — **Tous** · F01 · RG-ADM-08

- Corps ou paramètres : actuel, nouveau (8 caractères au moins)
- Réponse : 204
- Erreurs : 400 mot de passe actuel faux ou nouveau trop court

### `GET /api/v1/sante/`

Vérifier que le serveur répond (démo) — **Public**

- Réponse : 200 {"statut": "ok"}

## Admission

Code d'accès de la vague, compte candidat, dossier et examen (F06, F07, F08, F19).

### `GET /api/v1/admission/vague/`

Savoir si l'admission est ouverte — **Public** · F06 · RG-ADM-07

- Réponse : 200 annee, ouverte, fin (jamais le code)

### `POST /api/v1/admission/comptes/`

Créer un compte candidat avec le code d'accès — **Public** · F06 · RG-ADM-07

- Corps ou paramètres : code_acces, nom, prenoms, date_naissance, telephone, email, mot_de_passe
- Réponse : 201 access, refresh
- Erreurs : 400 « Code d'accès invalide ou admission fermée » (message unique, sans dire lequel) ; 400 e-mail déjà utilisé

Requête :

```json
{
  "code_acces": "ADM-7K4Q-29",
  "nom": "ABENA MEKONGO",
  "prenoms": "Christelle Danielle",
  "date_naissance": "2007-03-12",
  "telephone": "699123456",
  "email": "christelle.abena@gmail.com",
  "mot_de_passe": "••••••••"
}
```

### `GET /api/v1/admission/vague/code/`

Voir le code de la vague en cours — **Scolarité** · F19

- Réponse : 200 code, debut, fin, active

### `POST /api/v1/admission/vague/code/regenerer/`

Désactiver le code et en générer un nouveau — **Scolarité** · F19 · RG-ADM-07

- Réponse : 200 nouveau code

### `GET /api/v1/candidatures/moi/`

Mon dossier et ses pièces — **Candidat** · F06

- Réponse : 200 statut, motif, pieces[] avec avis et motif

### `PATCH /api/v1/candidatures/moi/`

Compléter mes informations — **Candidat** · F06

- Corps ou paramètres : champs d'identité
- Réponse : 200
- Erreurs : 409 dossier ni en brouillon ni en complément demandé

### `POST /api/v1/candidatures/moi/pieces/`

Déposer une pièce — **Candidat** · F06

- Corps ou paramètres : multipart : type, fichier (PDF, JPG, PNG)
- Réponse : 201 pièce
- Erreurs : 400 format ou taille refusés ; 409 dossier verrouillé

### `DELETE /api/v1/candidatures/moi/pieces/{id}/`

Retirer une pièce — **Candidat** · F06

- Réponse : 204
- Erreurs : 409 dossier verrouillé

### `POST /api/v1/candidatures/moi/soumettre/`

Soumettre le dossier — **Candidat** · F06 · RG-ADM-01

- Réponse : 200 statut SOUMIS
- Erreurs : 409 pièce obligatoire manquante

### `GET /api/v1/pieces/{id}/fichier/`

Ouvrir le fichier d'une pièce — **Candidat, Scolarité** · F07 · T-AZ-07

- Réponse : 200 le fichier
- Erreurs : 403 pièce d'un autre candidat

### `GET /api/v1/candidatures/`

Lister les dossiers — **Scolarité** · F07

- Corps ou paramètres : ?statut=SOUMIS&q=abena&page=1
- Réponse : 200 liste paginée

### `GET /api/v1/candidatures/{id}/`

Ouvrir un dossier — **Scolarité** · F07

- Réponse : 200 identité, pièces, historique

### `POST /api/v1/candidatures/{id}/examiner/`

Commencer l'examen — **Scolarité** · F07 · RG-ADM-01

- Réponse : 200 statut EN_EXAMEN
- Erreurs : 409 dossier non soumis

### `PATCH /api/v1/candidatures/{id}/pieces/{pid}/`

Donner son avis sur une pièce — **Scolarité** · F07

- Corps ou paramètres : avis (CONFORME, NON_CONFORME), motif si non conforme
- Réponse : 200
- Erreurs : 400 motif manquant

### `POST /api/v1/candidatures/{id}/valider/`

Valider : crée l'étudiant, son matricule et son inscription proposée — **Scolarité** · F08 · RG-ADM-04, RG-ADM-05

- Réponse : 201 etudiant, matricule
- Erreurs : 409 pièce non conforme ou statut différent de EN_EXAMEN

Réponse :

```json
{
  "etudiant": {
    "id": 318,
    "matricule": "26T015",
    "nom": "ABENA MEKONGO",
    "prenoms": "Christelle Danielle"
  },
  "inscription": {
    "id": 902,
    "statut": "PROPOSEE",
    "niveau": 1
  }
}
```

### `POST /api/v1/candidatures/{id}/rejeter/`

Rejeter le dossier — **Scolarité** · F08

- Corps ou paramètres : motif (obligatoire)
- Réponse : 200 statut REJETE
- Erreurs : 400 motif manquant

### `POST /api/v1/candidatures/{id}/demander-complement/`

Demander un complément — **Scolarité** · F08

- Corps ou paramètres : motif
- Réponse : 200 statut COMPLEMENT_DEMANDE

## Année, structure et paramètres

Ce que l'administrateur configure, et les périodes que la scolarité ouvre (F03, F17, F18).

### `GET /api/v1/annees/`

Lister les années académiques — **Tous** · F17

- Réponse : 200 libelle, dates, statut

### `POST /api/v1/annees/`

Créer une année — **Admin** · F17

- Corps ou paramètres : libelle, date_debut, date_fin
- Réponse : 201 statut PREPARATION

### `POST /api/v1/annees/{id}/activer/`

Activer l'année — **Admin** · F17

- Réponse : 200
- Erreurs : 409 une autre année est active

### `GET /api/v1/specialites/`

TC, IR, RC, RT — **Tous** · F03

- Réponse : 200

### `GET /api/v1/ues/`

Programme : UE et leurs EC — **Tous** · F03

- Corps ou paramètres : ?semestre=1&specialite=TC
- Réponse : 200 UE avec ecs[] et composantes[]

Réponse :

```json
{
  "code": "IT11",
  "semestre": 1,
  "specialite": "TC",
  "categorie": "FONDAMENTALE",
  "credits": 5,
  "valide_a": 10,
  "ecs": [
    {
      "id": 7,
      "code": "IT111",
      "intitule": "Analyse 1",
      "note_minimale": 10,
      "composantes": [
        {
          "type": "CC",
          "poids": 20
        },
        {
          "type": "TP",
          "poids": 20
        },
        {
          "type": "SN",
          "poids": 60
        }
      ]
    }
  ]
}
```

### `POST /api/v1/ues/`

Ajouter une UE — **Admin** · F03

- Corps ou paramètres : code, semestre, specialite, categorie, credits, valide_a
- Réponse : 201

### `PATCH /api/v1/ues/{id}/`

Modifier une UE — **Admin** · F03

- Réponse : 200
- Erreurs : 409 année clôturée

### `POST /api/v1/ecs/`

Ajouter un EC à une UE — **Admin** · F03 · RG-NOT-02

- Corps ou paramètres : ue, code, intitule, note_minimale, composantes[{type, poids}] (total 100)
- Réponse : 201
- Erreurs : 400 total des poids différent de 100

### `PATCH /api/v1/ecs/{id}/`

Modifier un EC, ses poids ou sa note minimale — **Admin** · F03 · RG-NOT-02

- Réponse : 200

### `GET /api/v1/parametres/`

Lire les paramètres — **Admin** · F03

- Réponse : 200 crédits, note éliminatoire, seuils de décision…

### `PATCH /api/v1/parametres/`

Modifier les paramètres — **Admin** · F03

- Réponse : 200

### `GET /api/v1/periodes/`

Périodes de l'année (admission, inscription, saisie, rattrapage) — **Tous** · F18

- Réponse : 200 type, semestre, debut, fin, ouverte

### `POST /api/v1/periodes/`

Créer une période — **Scolarité** · F18

- Corps ou paramètres : type, semestre, debut, fin
- Réponse : 201

### `PATCH /api/v1/periodes/{id}/`

Ouvrir, fermer ou décaler une période — **Scolarité** · F18

- Corps ou paramètres : ouverte, debut, fin
- Réponse : 200

## Comptes du personnel

Enseignants, scolarité, administrateurs (F02).

### `GET /api/v1/comptes/`

Lister les comptes du personnel — **Admin** · F02

- Corps ou paramètres : ?role=ENSEIGNANT&q=
- Réponse : 200 liste paginée

### `POST /api/v1/comptes/`

Créer un compte — **Admin** · F02 · RG-ADM-08, T-AZ-08

- Corps ou paramètres : nom, prenoms, email, role
- Réponse : 201 compte + mot_de_passe_provisoire (affiché une fois)
- Erreurs : 403 si appelé par la scolarité

### `PATCH /api/v1/comptes/{id}/`

Changer le rôle, désactiver ou réactiver — **Admin** · F02

- Corps ou paramètres : role, actif
- Réponse : 200

### `POST /api/v1/comptes/{id}/reinitialiser-mot-de-passe/`

Réinitialiser le mot de passe — **Admin** · F02 · RG-ADM-08

- Réponse : 200 mot_de_passe_provisoire

## Sections et affectations

Classes, groupes de TP, et qui enseigne quoi (F04, F05).

### `GET /api/v1/sections/`

Lister classes et groupes de TP — **Scolarité, Admin** · F04

- Corps ou paramètres : ?annee=&niveau=1&type=CLASSE
- Réponse : 200

### `POST /api/v1/sections/`

Créer une classe ou un groupe — **Scolarité** · F04

- Corps ou paramètres : annee, niveau, specialite, type, nom
- Réponse : 201

### `GET /api/v1/affectations/`

Lister les affectations — **Admin** · F05

- Corps ou paramètres : ?niveau=1&ec=&enseignant=
- Réponse : 200 enseignant, ec, ue, section, intervention

### `POST /api/v1/affectations/`

Affecter un enseignant — **Admin** · F05

- Corps ou paramètres : enseignant, ec, section, intervention (CLASSE, TP)
- Réponse : 201
- Erreurs : 409 un titulaire existe déjà pour cet EC et cette section

### `DELETE /api/v1/affectations/{id}/`

Retirer une affectation — **Admin** · F05

- Réponse : 204
- Erreurs : 409 des notes ont déjà été saisies

### `GET /api/v1/affectations/moi/`

Mes affectations et l'avancement de chaque saisie — **Enseignant** · F10

- Réponse : 200 ec, ue, section, intervention, etat par composante, saisies / effectif

Réponse :

```json
[
  {
    "id": 12,
    "ec": {
      "code": "IT141",
      "intitule": "Concepts fondamentaux des réseaux informatiques"
    },
    "ue": "IT14",
    "section": "ITT1 · A",
    "intervention": "CLASSE",
    "effectif": 32,
    "composantes": {
      "CC": {
        "statut": "SOUMISE",
        "saisies": 32
      },
      "SN": {
        "statut": "BROUILLON",
        "saisies": 28
      }
    }
  }
]
```

## Étudiants et inscriptions

Import, dossier étudiant, inscription annuelle et placement (F04, F09, F20, F24).

### `POST /api/v1/etudiants/import/`

Importer les étudiants existants (CSV) — **Scolarité** · F20

- Corps ou paramètres : multipart : fichier ; ?apercu=true pour tester sans rien écrire
- Réponse : 200 rapport ligne par ligne, puis 201 à la confirmation
- Erreurs : 400 colonnes manquantes

### `GET /api/v1/etudiants/`

Rechercher un étudiant — **Scolarité** · F24

- Corps ou paramètres : ?q=mbarga&niveau=1&section=
- Réponse : 200 liste paginée

### `GET /api/v1/etudiants/{id}/`

Dossier étudiant : identité, inscriptions, notes, décisions, historique — **Scolarité** · F24

- Réponse : 200

### `GET /api/v1/inscriptions/moi/courante/`

Mon inscription proposée : EC par UE, dettes — **Étudiant** · F09 · RG-INS-02

- Réponse : 200 statut, specialite, classe, groupe_tp, ues[] avec ecs[] et en_dette

### `POST /api/v1/inscriptions/moi/courante/confirmer/`

Confirmer mon inscription — **Étudiant** · F09 · RG-INS-03

- Réponse : 200 statut CONFIRMEE
- Erreurs : 409 période d'inscription fermée

### `GET /api/v1/inscriptions/`

Lister les inscriptions — **Scolarité** · F04

- Corps ou paramètres : ?annee=&statut=CONFIRMEE&niveau=
- Réponse : 200 liste paginée

### `PATCH /api/v1/inscriptions/{id}/`

Placer : spécialité, classe, groupe de TP — **Scolarité** · F04 · RG-INS-03, RG-INS-04

- Corps ou paramètres : specialite, classe, groupe_tp
- Réponse : 200

### `POST /api/v1/inscriptions/{id}/valider/`

Valider l'inscription — **Scolarité** · F09

- Réponse : 200 statut VALIDEE
- Erreurs : 409 non confirmée

## Notes

La saisie passe toujours par une affectation : c'est elle qui fixe le périmètre de l'enseignant (F10, F11, F12, F21).

### `GET /api/v1/affectations/{id}/notes/`

Feuille de saisie d'une composante — **Enseignant** · F10 · RG-NOT-03, T-AZ-03, T-AZ-04

- Corps ou paramètres : ?type=SN (CC, TP, SN, RATTRAPAGE, NOTE)
- Réponse : 200 periode, ponderation, lignes[] (étudiant, valeur, absent, statut)
- Erreurs : 403 affectation d'un autre enseignant ; 400 type non autorisé (TP pour un titulaire, CC ou SN pour un encadrant de TP)

Réponse :

```json
{
  "affectation": 12,
  "type": "SN",
  "periode": {
    "ouverte": true,
    "fin": "2026-12-18T23:59:00+01:00"
  },
  "statut": "BROUILLON",
  "lignes": [
    {
      "ligne": 5531,
      "matricule": "25T014",
      "nom": "MBARGA ONANA Aïcha Laure",
      "valeur": 13.75,
      "absent": false
    },
    {
      "ligne": 5532,
      "matricule": "25F008",
      "nom": "FOUDA ATANGANA Clarisse Josiane",
      "valeur": null,
      "absent": true
    }
  ]
}
```

### `PUT /api/v1/affectations/{id}/notes/`

Enregistrer en brouillon — **Enseignant** · F10 · RG-NOT-01, RG-NOT-04, T-AZ-12

- Corps ou paramètres : type, notes[{ligne, valeur, absent}]
- Réponse : 200 brouillon enregistré
- Erreurs : 400 erreurs par ligne (0 à 20, deux décimales) ; 409 période de saisie fermée ; 409 notes déjà soumises

Requête :

```json
{
  "type": "SN",
  "notes": [
    {
      "ligne": 5531,
      "valeur": 13.75,
      "absent": false
    },
    {
      "ligne": 5533,
      "valeur": 25,
      "absent": false
    }
  ]
}
```

Erreur 400 :

```json
{
  "code": "notes_invalides",
  "detail": "Certaines notes sont invalides.",
  "erreurs": {
    "notes[1].valeur": [
      "La note doit être comprise entre 0 et 20."
    ]
  }
}
```

### `POST /api/v1/affectations/{id}/notes/soumettre/`

Soumettre une composante — **Enseignant** · F11 · RG-NOT-04, T-AZ-05

- Corps ou paramètres : type
- Réponse : 200 statut SOUMISE, notes verrouillées
- Erreurs : 409 notes manquantes ou période fermée

### `GET /api/v1/notes/a-publier/`

Composantes soumises, en attente de publication — **Scolarité** · F11

- Corps ou paramètres : ?niveau=&ec=&section=
- Réponse : 200 ec, section, type, soumise_le, enseignant

### `POST /api/v1/notes/publier/`

Publier une composante pour une section — **Scolarité** · F11

- Corps ou paramètres : ec, section, type
- Réponse : 200 statut PUBLIEE
- Erreurs : 409 composante non soumise

### `POST /api/v1/notes/{id}/corriger/`

Corriger une note publiée — **Scolarité** · F12 · RG-NOT-06, T-AZ-13

- Corps ou paramètres : valeur, absent, motif (obligatoire)
- Réponse : 200 note + correction historisée
- Erreurs : 400 motif manquant ; 409 année clôturée

### `GET /api/v1/notes/{id}/historique/`

Historique des corrections d'une note — **Scolarité** · F12

- Réponse : 200 ancienne_valeur, nouvelle_valeur, motif, auteur, le

## Résultats et documents

Tout est calculé par le serveur à partir des notes publiées (F13, F14, F23).

### `GET /api/v1/etudiants/moi/resultats/`

Mes résultats : UE, EC, moyennes, crédits, rattrapage — **Étudiant** · F14 · RG-VAL-01 à 08, T-AZ-06

- Corps ou paramètres : ?annee=&semestre=1
- Réponse : 200 seulement les notes publiées

Réponse :

```json
{
  "semestre": 1,
  "moyenne": 11.86,
  "credits": {
    "acquis": 23,
    "total": 30
  },
  "ues": [
    {
      "code": "IT12",
      "credits": 7,
      "valide_a": 10,
      "moyenne": 9.5,
      "validee": false,
      "ecs": [
        {
          "code": "IT121",
          "intitule": "Optique",
          "moyenne": 12.5,
          "rattrapage": false
        },
        {
          "code": "IT122",
          "intitule": "Électromagnétisme et électrostatique",
          "moyenne": 8.5,
          "rattrapage": true
        }
      ]
    }
  ],
  "rattrapage": {
    "debut": "2027-01-12",
    "fin": "2027-01-16",
    "ecs": [
      "IT122",
      "IT123"
    ]
  },
  "decision": null
}
```

### `GET /api/v1/etudiants/{id}/resultats/`

Résultats d'un étudiant — **Scolarité** · F13

- Réponse : 200 même format

### `GET /api/v1/etudiants/moi/releve/`

Relevé de notes en PDF — **Étudiant** · F14 · RG-REL-01, RG-REL-02, T-AZ-02

- Corps ou paramètres : ?semestre=1
- Réponse : 200 application/pdf
- Erreurs : 404 aucune note publiée pour ce semestre

### `GET /api/v1/etudiants/moi/attestation/`

Attestation de scolarité en PDF — **Étudiant** · F23

- Réponse : 200 application/pdf
- Erreurs : 409 inscription non validée

## Tableaux de bord et clôture

Une réponse adaptée au rôle, et la clôture qui fige l'année (F15, F22).

### `GET /api/v1/tableau-de-bord/`

Chiffres clés et tâches du rôle connecté — **Tous** · F15

- Réponse : 200 indicateurs[], taches[], calendrier[]

### `GET /api/v1/annees/{id}/cloture/apercu/`

Ce que la clôture va produire — **Scolarité** · F22 · RG-VAL-07

- Réponse : 200 admis, admis avec dette, redoublants, inscriptions à créer

### `POST /api/v1/annees/{id}/cloturer/`

Clôturer l'année — **Scolarité** · F22 · RG-VAL-09, T-CAL-10, T-CAL-11

- Corps ou paramètres : confirmation : le libellé de l'année, ex. "2026-2027"
- Réponse : 200 décisions figées, inscriptions N+1 proposées avec dettes
- Erreurs : 409 rattrapage non terminé ou notes non publiées ; 400 confirmation incorrecte
