# SIGIS — Référentiel V2.0

> Source : [référentiel sur claude.ai](https://claude.ai/artifact/DLGGRYw2emJ78aFtPWPznu) · export du 7 déc. 2026. En cas d'écart, la version claude.ai fait foi jusqu'à ce que ce fichier soit mis à jour.

Ce référentiel est la seule source de vérité du projet SIGIS : les décisions qu'il contient s'appliquent à toute l'équipe et à Claude Code. Il remplace, pour ce qui y est écrit, les propositions reçues (collecte terrain, architecture technique, cahier des charges de 44 pages). Version V2.0 du 7 décembre 2026 : la structure est gelée et alignée sur le programme officiel ITT de SUP'PTIC (vocabulaire UE et EC, spécialités). Seules les valeurs des paramètres et les données de la partie 10 peuvent encore évoluer (versions V2.x).

## 1. Contexte et objectifs

À SUP'PTIC, l'admission, l'inscription, la saisie des notes et la délivrance des relevés passent aujourd'hui par des dossiers papier, des fichiers Excel et des guichets. SIGIS met ce parcours en ligne, sans inventer de nouveau processus.

Le projet est réalisé dans le cours d'architectures client-serveur. Son but pédagogique est de montrer une architecture 3-tiers : un seul serveur API, consommé par plusieurs clients différents (web et mobile) sur un réseau local.

- **Équipe** : 5 étudiants.
- **Échéance** : mercredi 9 décembre 2026, retards inclus.
- **Rendu** : présentation et démonstration uniquement, pas de rapport écrit.
- **Technologies** : libres, aucune n'est imposée par l'enseignant.

## 2. Périmètre et MVP

La démo couvre le parcours complet candidat → étudiant → notes → relevé pour le **cycle ITT**.

**Fonctionnalités indispensables (MVP)**

*Accès et administration*

- **F01** Connexion, déconnexion, jeton JWT ; changement de son mot de passe *(tous)*
- **F02** Comptes du personnel (enseignants, scolarité) créés avec un mot de passe provisoire, rôles, réinitialisation d'un mot de passe *(administrateur)*
- **F03** Structure : spécialités, niveaux, semestres, UE, EC, pondérations, notes minimales *(administrateur)*
- **F04** Sections (classes, groupes de TP) et placement des étudiants *(scolarité)*
- **F05** Affectation des enseignants : EC, intervention, section, année *(administrateur)*
- **F17** Création de l'année académique *(administrateur)*
- **F18** Ouverture et fermeture des périodes : inscription, saisie des notes, rattrapage *(scolarité)*

*Admission*

- **F19** Code d'accès de la vague d'admission : création, période de validité, désactivation *(scolarité)*
- **F06** Création du compte candidat avec son code d'accès, dépôt du dossier avec pièces *(candidat)*
- **F07** Examen du dossier : valider, rejeter avec motif, demander un complément *(scolarité)*
- **F08** Fiche étudiant et matricule créés à la validation *(système)*
- **F20** Import des étudiants déjà inscrits (niveaux 2 et 3), sans passer par l'admission *(scolarité)*

*Inscription et notes*

- **F09** Inscription proposée (programme du niveau et de la spécialité + dette) et confirmation *(étudiant)*
- **F10** Saisie des notes par composante, pour ses sections *(enseignant)*
- **F11** Soumission puis publication des notes *(enseignant, scolarité)*
- **F12** Correction d'une note publiée, avec trace *(scolarité)*
- **F13** Calcul des moyennes, crédits et décision de passage *(système)*
- **F21** Session de rattrapage : liste des étudiants et EC concernés, saisie et publication des notes *(système, enseignant, scolarité)*
- **F22** Clôture du semestre et de l'année : décisions de jury, création des inscriptions proposées de l'année suivante *(scolarité)*

*Relevés et clients*

- **F14** Notes publiées et relevé PDF *(étudiant)*
- **F23** Attestation de scolarité PDF, pour une inscription validée *(étudiant)*
- **F24** Dossier étudiant : fiche complète (identité, pièces, inscriptions, notes, décisions) *(scolarité)*
- **F15** Tableau de bord simple par rôle *(tous)*
- **F16** Client Android : connexion, notes, relevé et attestation, profil ; l'inscription se fait sur le web *(étudiant)*

**Hors périmètre** : paiement des frais, emplois du temps, présences, organisation du concours d'entrée, e-mails, vérification d'authenticité des relevés par QR code, archivage.

## 3. Acteurs, rôles et permissions

SIGIS a 5 rôles. Chaque compte a un seul rôle, et **toutes les permissions sont vérifiées côté serveur**, jamais seulement dans l'interface.

**Candidat** — personne admise au concours qui constitue son dossier d'inscription définitive.

- Peut : créer son compte avec le code d'accès de la vague, déposer son dossier et ses pièces, répondre à une demande de complément, suivre l'état du dossier.
- Ne peut pas : créer un compte sans code d'accès valide, modifier son dossier après soumission, voir le dossier d'un autre candidat.

**Étudiant** — candidat validé, identifié par son matricule.

- Peut : confirmer son inscription, consulter ses notes publiées, télécharger son relevé (web et Android).
- Ne peut pas : choisir ses enseignements, voir des notes non publiées ou les données d'un autre étudiant.

**Enseignant** — affecté à des EC pour des sections précises.

- Peut : voir ses affectations et ses étudiants, saisir la composante liée à son intervention pour ses sections, soumettre ses notes.
- Ne peut pas : toucher aux autres sections ou composantes, modifier une note soumise, changer les pondérations.

**Agent de scolarité**

- Peut : gérer le code d'accès de la vague d'admission ; examiner, valider ou rejeter les dossiers ; importer les étudiants déjà inscrits ; consulter les dossiers étudiants ; gérer les sections et y placer les étudiants ; ouvrir et fermer les périodes ; valider les inscriptions ; publier les notes ; corriger une note publiée avec motif ; clôturer le semestre et l'année.
- Ne peut pas : saisir des notes, créer des comptes du personnel, modifier la structure ou les paramètres.

**Administrateur**

- Peut : créer l'année académique ; gérer les comptes du personnel, leurs rôles et réinitialiser un mot de passe ; gérer la structure (spécialités, UE, EC, pondérations, notes minimales) ; affecter les enseignants ; modifier les paramètres.
- Ne peut pas : saisir ou publier des notes, décider d'une admission.

**Règle de périmètre** : le rôle ne suffit jamais. Le serveur vérifie aussi le périmètre à chaque requête : ses propres données pour le candidat et l'étudiant, ses affectations (EC + section + année + intervention) pour l'enseignant.

## 4. Structure pédagogique

Le programme suit le système LMD : **30 crédits par semestre, 60 par année**. Les crédits sont acquis **par** UE validée, pas par EC. Les codes sont ceux du programme officiel : l'UE IT11 contient les EC IT111 et IT112.

**Le programme (identique pour tous les étudiants d'un niveau et d'une spécialité)**

- **Cycle** : ITT
  - **Spécialité** : tronc commun aux semestres 1 à 3, puis Informatique et Réseaux (IR), Radiocommunications (RC) ou Réseaux et Télécoms (RT) à partir du semestre 4
    - **Niveau** : 1, 2, 3
      - **Semestre** : deux par niveau, numérotés de 1 à 6 sur le cycle (ITT1 = S1 et S2), 30 crédits chacun
        - **UE** (unité d'enseignement) : regroupe un ou plusieurs EC, porte les crédits et sa note de validation (10 ou 12) ; catégorie fondamentale, optionnelle ou transversale
          - **EC** (élément constitutif) : porte les composantes d'évaluation, leurs poids et sa propre note minimale

**L'organisation d'une année académique**

- **Année académique** : par exemple 2026-2027. Indispensable, car les dettes et les redoublements se suivent d'une année à l'autre.
- **Section** : un groupe d'étudiants d'un niveau, de deux types :
  - **classe** (A, B…) pour le cours magistral, le TD, le CC et la SN ;
  - **groupe de TP** (souvent G1 à G4) en niveau 1 et 2. En niveau 3, la classe n'est pas divisée : un seul groupe.

- Chaque année, un étudiant appartient à **une classe** et à **un groupe de TP**.

**Les affectations des enseignants**

Une affectation = **enseignant + EC + type d'intervention + section + année**.

| Type d'intervention | Qui | Notes saisies |
|---|---|---|
| Classe (CM, TD, CC, SN) | L'enseignant de la classe | CC et SN |
| TP | L'enseignant du groupe de TP ; le même que celui de la classe si elle n'est pas divisée | TP |

Exemple : EC « Programmation (langage C) » (IT132), ITT1, 2026-2027 : un enseignant pour la classe A, un autre pour la classe B, deux enseignants de TP qui se partagent G1-G2 et G3-G4.

**Candidature et fiche étudiant sont deux objets distincts.** La personne garde le même compte, mais la fiche étudiant (matricule, spécialité, niveau, sections) n'est créée qu'à la validation de la candidature.

## 5. Règles métier

Chaque règle a un numéro, cité dans le code, les issues et les tests. Les valeurs chiffrées (seuils, pondérations) sont dans les paramètres (partie 6).

**Admission (RG-ADM)**

- **RG-ADM-01** Statuts : Brouillon → Soumis → En examen → Complément demandé → Validé ou Rejeté.
- **RG-ADM-02** Après soumission, le dossier n'est plus modifiable, sauf pour un complément demandé.
- **RG-ADM-03** Rejet ou demande de complément : motif écrit obligatoire, visible par le candidat.
- **RG-ADM-04** Validation seulement si toutes les pièces obligatoires sont conformes. 
- **RG-ADM-05** La validation crée la fiche étudiant et un matricule unique, immuable, jamais réattribué, généré en transaction. 
- **RG-ADM-06** Un compte par personne : e-mail unique.
- **RG-ADM-07** Un compte candidat ne se crée qu'avec le code d'accès de la vague en cours : un code commun à tous les admis, communiqué en personne, valable pendant la période d'admission. Hors période, aucun compte candidat ne peut être créé. La scolarité peut désactiver le code et en générer un nouveau à tout moment.
- **RG-ADM-08** Les comptes du personnel sont créés par l'administrateur avec un mot de passe provisoire, à changer à la première connexion.

**Inscription (RG-INS)**

- **RG-INS-01** Une inscription par étudiant et par année académique.
- **RG-INS-02** Inscription proposée = EC du programme du niveau et de la spécialité + EC en dette. 
- **RG-INS-03** L'étudiant confirme, la scolarité valide. Aucun choix : les UE optionnelles du programme sont suivies par tous, sans prérequis. La spécialité (à partir du semestre 4) est attribuée par la scolarité au placement.
- **RG-INS-04** Toute inscription et modification reste dans l'historique.

**Notes (RG-NOT)**

- **RG-NOT-01** Note de 0 à 20, deux décimales au plus. ABS compte 0 mais reste distinct d'un 0.
- **RG-NOT-02** Composantes CC, TP, SN ; poids fixés par l'administrateur au niveau de l'EC, total 100 %. Pas de TP = pas de composante TP. Sport, discipline, éducation civique, visite d'entreprise, stage et PFE : une note unique. 
- **RG-NOT-03** Seul l'enseignant affecté (EC + section + année) saisit la composante de son intervention : l'enseignant de la classe saisit CC et SN, l'enseignant du groupe saisit TP.
- **RG-NOT-04** Cycle : Brouillon → Soumise (enseignant) → Publiée (scolarité). Une note soumise est verrouillée pour l'enseignant.
- **RG-NOT-05** L'étudiant ne voit que ses notes publiées.
- **RG-NOT-06** Après publication, seule la scolarité corrige, avec motif ; ancienne valeur, nouvelle, auteur et date conservés.
- **RG-NOT-07** Rattrapage : l'enseignant de la classe saisit la note de rattrapage des seuls EC éligibles (RG-VAL-06). Elle remplace la note de SN, sans plafond, et suit le même cycle Brouillon → Soumise → Publiée.

**Validation et passage (RG-VAL)**

- **RG-VAL-01** Moyenne d'EC = somme des notes de composantes × leurs poids.
- **RG-VAL-02** Moyenne d'UE = moyenne simple de ses EC (les EC n'ont pas de crédits).
- **RG-VAL-03** Un EC est validé si sa moyenne atteint sa propre note minimale (10 par défaut).
- **RG-VAL-04** Une UE est validée si sa moyenne atteint sa note de validation (« validé à » 10 ou 12) et qu'aucun de ses EC n'est sous la note éliminatoire : les EC se compensent entre eux. Les crédits de l'UE sont alors acquis. 
- **RG-VAL-05** Moyenne du semestre et de l'année = moyenne des UE pondérée par leurs crédits.
- **RG-VAL-06** Rattrapage : seule une UE non validée y donne droit, et seulement pour ses EC sous leur note minimale. Après le rattrapage, moyennes et validations sont recalculées.
- **RG-VAL-07** Décision annuelle : 60 crédits → Admis ; 42 à 59 → Admis avec dette ; moins de 42 → Redouble. 
- **RG-VAL-08** Dette : les EC sous leur note minimale des UE non validées après rattrapage sont repris l'année suivante. Pas de passage en N+2 avec une dette du niveau N. 
- **RG-VAL-09** Clôture : après le rattrapage, la scolarité clôture l'année. Les décisions sont figées et les inscriptions proposées de l'année suivante sont créées, dettes comprises. 
- **RG-VAL-10** Moyennes, crédits et décisions sont calculés par le serveur, jamais saisis.

**Relevés (RG-REL)**

- **RG-REL-01** Relevé généré uniquement à partir de notes publiées.
- **RG-REL-02** Contenu : identité avec photo, matricule, spécialité, niveau, année, semestre ; EC regroupés par UE avec notes par composante et moyenne ; moyenne et crédits par UE ; total des crédits ; UE en dette ; décision ; date d'édition. 
- **RG-REL-03** Généré à la demande, jamais stocké ; mention « Document généré par SIGIS, sans valeur officielle ».

## 6. Paramètres

Toutes les valeurs encore incertaines sont stockées dans une table de paramètres modifiable par l'administrateur, jamais écrites dans le code. Quand le terrain confirme ou corrige une valeur, on change une ligne : l'UML, l'API et le code ne bougent pas.

| Paramètre | Valeur provisoire | Source |
|---|---|---|
| Notes minimales de validation | UE : 10 ou 12 · EC : 10 | UE : programme officiel · EC : à fournir |
| Note éliminatoire d'un EC | 7/20 | À fournir |
| Pondération par défaut d'un EC sans TP | CC 40 % · SN 60 % | Décidé, modifiable par EC |
| Pondération par défaut d'un EC avec TP | CC 20 % · TP 20 % · SN 60 % | Décidé, modifiable par EC |
| Pondération des EC sans CC ni SN (sport, discipline, éducation civique, visite, stage, PFE) | Note unique 100 % | Décidé |
| Comparaison au seuil | Sur la moyenne arrondie à deux décimales | Décidé |
| Crédits par semestre / par année | 30 / 60 |  |
| Crédits minimum pour passer | 42 sur 60 | Décidé |
| Formats et taille des pièces | PDF, JPG, PNG ; 5 Mo par fichier | À fournir |
| Format du matricule | Année sur 2 chiffres + une lettre majuscule  + numéro sur 3 chiffres, ex. 24T049 | Décidé |
| Durée du jeton d'accès / de rafraîchissement | 30 min / 1 jour |  |

## 7. Choix techniques et architecture

SIGIS suit une architecture **3-tiers** : les clients ne parlent qu'à l'API, et seule l'API accède à la base de données.

| Tier | Composant | Technologie |
|---|---|---|
| 1 · Présentation | Client web, tous les rôles | React |
| 1 · Présentation | Client mobile, espace étudiant | Java Android |
| 1 · Présentation | Démonstration de l'API seule | Postman ou curl |
| 2 · Application | API REST : règles métier, permissions, calculs, PDF | Django REST Framework |
| 3 · Données | Base de données | PostgreSQL |

**Décisions**

- **Échanges** : HTTP + JSON. Routes versionnées `/api/v1/...`. Authentification par jeton JWT (accès court + rafraîchissement).
- **Permissions par objet** : chaque requête vérifie le rôle ET le périmètre (ses propres données, ses sections affectées).
- **Contrat d'API** : `openapi.yaml` **généré depuis le code** avec drf-spectacular, jamais écrit à la main.
- **Diagramme de classes** : **généré depuis les modèles Django** (django-extensions). Les modèles Django sont la source de vérité du schéma de données.
- **Déploiement** : Docker Compose avec trois conteneurs : API, PostgreSQL, Nginx (qui sert le client React). Un volume pour les fichiers déposés. Une commande de seed pour les données de démo.
- **Démo en réseau local** : tous les appareils sur le même Wi-Fi ; le téléphone joint le serveur par **l'adresse IP du PC serveur**, jamais par localhost. HTTP accepté en démo, HTTPS en production.
- **Pourquoi pas 1-tier, 2-tiers ou microservices** : 1-tier n'est pas du client-serveur ; 2-tiers met la logique dans chaque client ; les microservices sont surdimensionnés pour un seul domaine et 3 jours. Le n-tiers reste une perspective (service PDF ou notifications séparés).

## 8. Identité visuelle

Le [système de design SIGIS](https://claude.ai/artifact/M5gEK8fCTH2GaeuWZUJT9T) est la référence complète pour tout ce qui est visuel : tokens, composants, inventaire des écrans, logos. Ce référentiel n'en reprend que les décisions principales ; en cas d'écart, c'est le système de design qui fait foi.

- **Logo** : un mortier posé sur un serveur, suivi de SIGIS, sans signature. Tuile turquoise uniquement pour l'icône d'appli ; logo blanc dans le menu latéral ; turquoise #1F8A8A sur les pages claires sans menu.
- **Cadre d'application** : menu latéral turquoise #187373 (bleu presque noir en thème sombre) de 240 px, barre du haut, contenu sur fond clair d'au plus 1200 px. Densité moyenne : lignes et contrôles de 44 px.
- **Deux thèmes**, clair et sombre, avec les mêmes composants : seuls les tokens de couleur changent. Action principale en turquoise foncé #187373 (clair) et turquoise vif #3FBDB6 (sombre).
- **Typographie et icônes** : Space Grotesk pour les titres, Inter pour le texte, icônes Lucide.
- **Composants** : shadcn/ui pour le web et Material 3 pour Android, habillés avec les tokens.
- **Accessibilité** (WCAG 2.2 AA) : contrastes vérifiés dans les deux thèmes, focus clavier visible, statut jamais indiqué par la couleur seule.
- **Rédaction** : vouvoiement ; dates « 7 déc. 2026 » ; notes « 13,20 / 20 ».
- **Documents PDF** : relevé et attestation sur un même gabarit A4 en noir et blanc.

## 9. Scénarios de démo et cas de test

Le projet est terminé quand ces 7 scénarios passent de bout en bout et que les cas de test de l'onglet @ sont automatisés et réussis.

**Scénarios de démo**

1. **Parcours complet** : un candidat crée son compte avec le code d'accès → dépose son dossier → la scolarité le valide (matricule créé, ex. 26K014) → l'étudiant confirme son inscription → les enseignants saisissent et soumettent les notes → la scolarité publie → l'étudiant télécharge son relevé et son attestation.
2. **Multi-clients** : une note publiée depuis le client web apparaît sur le client Android de l'étudiant, sur le même réseau local.
3. **API seule** : avec Postman, un appel sans jeton reçoit 401, un appel avec le mauvais rôle reçoit 403.
4. **Enseignant de TP** : il saisit les notes de TP de son groupe, et le serveur refuse toute saisie pour un autre groupe ou une autre composante.
5. **Compensation** : une UE est validée malgré un EC sous sa note minimale, parce que la moyenne de l'UE atteint son seuil et qu'aucun EC n'est sous la note éliminatoire.
6. **Rattrapage** : une UE non validée ouvre le rattrapage pour ses seuls EC sous leur note minimale ; la note de rattrapage remplace la SN et l'UE devient validée.
7. **Clôture et dette** : à la clôture, un étudiant à 48 crédits passe avec dette, et son inscription de l'année suivante contient les EC ratés.

## 10. Données à fournir

Reçu le 7 déc. 2026 : le programme officiel ITT de SUP'PTIC (document de 2018-2019). Il est transcrit dans le fichier programmes_itt.csv du projet SIGIS : 12 programmes (S1 à S3 en tronc commun, S4 à S6 pour IR, RC et RT), 70 UE, 144 EC, chaque semestre vérifié à 30 crédits. C'est la donnée de départ du chargement initial (seed). Petites erreurs du document corrigées à la transcription : codes IT171 et IT172 du semestre 2 renommés IT271 et IT272, EC Électrotechnique sans code nommé IT252, « 651 » nommé IT651, « Anglais / Français général 1 » du semestre 2 renommé « général 2 ».

Toutes les règles sont tranchées et le programme officiel est intégré. Il reste à fournir, sans changer le modèle :

- la note minimale de chaque EC (le programme officiel ne donne que la note de validation des UE) ;
- la pondération CC / TP / SN réelle des EC qui s'écartent de la règle par défaut ;
- la note éliminatoire ;
- la liste des pièces du dossier d'admission.

## 11. Journal des versions et des décisions

**Numérotation** : V0.x = brouillons, la structure peut changer · V1.0 = gel de la structure (lundi midi) · V1.1, V1.2… = valeurs et précisions, sans effet sur le modèle · V2.0 = changement de structure après le gel, à éviter. Publication au plus deux fois par jour, aux points de synchronisation de midi et du soir.

**Versions**

| Version | Date | Changement | Type |
|---|---|---|---|
| V2.0 | 7 déc. 2026 | Programme officiel ITT intégré (programmes_itt.csv) : vocabulaire UE (crédits, note de validation) et EC (composantes, note minimale) à la place de module et UE ; spécialités IR, RC, RT dès le semestre 4 ; catégories d'UE ; pondération par défaut et note unique ; partie 8 : menu turquoise. | Structure |
| V1.0 | 7 déc. 2026 | Gel de la structure : règles tranchées (rattrapage, compensation, moyenne simple des UE, notes minimales par UE et module, dette par UE), code d'accès commun, fonctionnalités F17 à F24, cycle ITT seul, partie 8 alignée sur le système de design | Structure |
| V0.1 | 7 déc. 2026 | Première version, fusion de la collecte terrain, de l'architecture technique, du cahier des charges et des informations terrain de Germain | — |

**Décisions prises et propositions écartées**

- **Django REST Framework**, pas Node.js : ORM et permissions intégrés, délai de 3 jours.
- **Client Java Android inclus** : preuve qu'un même serveur sert plusieurs clients.
- **Pas de prérequis ni de fourchette de crédits ; les UE optionnelles du programme sont suivies par tous**.
- **Validation par UE**, pas de compensation dans le semestre : fonctionnement réel de l'école.
- **Pas de rôle « responsable pédagogique »** : ses droits vont à l'administrateur et à la scolarité.
- **Notes Brouillon → Soumise → Publiée** : deux acteurs, sans validation intermédiaire.
- **Pondérations fixées par l'administrateur** : équité entre les classes d'un niveau.
- **Relevé généré à la demande, non stocké** : toujours conforme aux notes.
- **Ni rapport, ni guide utilisateur, ni rapport de tests** : seules la présentation et la démo sont demandées.
- **main protégée + une branche par fonctionnalité**, sans `develop` ni `release` : adapté à 5 personnes et 3 jours.
- **Redis en bonus seulement** (notifications temps réel) : pas indispensable au MVP.
