# SIGIS

Système de design de SIGIS, le système intégré de gestion des inscriptions et de la scolarité de SUP'PTIC. Il sert au client web (React) et au client Android (Java), en thème clair et en thème sombre. Toute couleur, taille ou espacement d'un écran vient d'un token de ce système, jamais d'une valeur écrite à la main.

## Principes et atmosphère

SIGIS doit paraître **sobre, fiable et clair**. C'est un outil administratif : on y dépose un dossier, on y lit ses notes. Quand un choix hésite, on prend le plus calme et le plus lisible.

- **Densité moyenne** : tableaux compacts (lignes de 44 px), formulaires aérés (`space-4` entre les champs).
- Un cadre d'application stable : menu latéral turquoise à gauche (bleu presque noir en thème sombre), barre du haut, contenu sur fond clair.
- Une seule action principale par écran, en `action`.
- Chaque statut porte toujours un libellé (« Validé », « Rejeté »), jamais la couleur seule.
- Les deux thèmes ont les mêmes composants. Seuls les tokens de couleur changent de valeur.

## Logo

Le logo est dans le groupe **Logos** (voir son README).

| Usage | Fichier | Couleur |
| --- | --- | --- |
| Icône de lancement (Android, favicon) | icone-appli.svg | tuile `brand`, symbole blanc |
| Menu latéral (les deux thèmes) | logo-theme-sombre.svg | blanc sur `nav-bg` |
| Pages sans menu, thème clair (connexion, relevé PDF) | logo-theme-clair.svg | turquoise `brand` |
| Pages sans menu, thème sombre | logo-theme-sombre.svg | blanc |

La tuile n'existe que pour l'icône de lancement. Dans l'interface, le symbole est posé directement sur le fond.

## Couleurs

Les tokens sont **sémantiques** : ils nomment un rôle (`action`, `ink`), pas une couleur. Passer du thème clair au thème sombre ne change aucun composant : chaque token pointe vers une autre valeur.

- `bg`, `surface`, `border` : fond de page, cartes, séparateurs.
- `ink` pour les titres, `text` pour le texte courant, `text-muted` pour les dates et les aides.
- `action` pour les boutons principaux et les liens, `action-hover` au survol, `on-action` pour le texte posé dessus.
- `brand` est le turquoise de marque : icône, logo en thème clair, grands aplats. **Jamais pour du texte de taille normale sur blanc** (contraste 4,1:1).
- Menu latéral : `nav-bg` (turquoise #187373 en clair, dans la continuité de la tuile de l'icône ; #0F1D2C en sombre), `nav-text`, `nav-text-active`, `nav-active-bg`, `nav-indicator`, `nav-border`.
- Statuts : `success` / `success-bg` (Validé, Admis, Publiée, Période ouverte), `warning` / `warning-bg` (En attente, Complément demandé, Soumise, Rattrapage, Admis avec dette), `danger` / `danger-bg` (Rejeté, Redouble, erreurs). Les états neutres (Soumis, Brouillon, Période fermée, Pas encore publié) utilisent `neutral-bg` et `text-muted`.
- `action-subtle` : fond léger d'un élément sélectionné (ligne de tableau, élément de liste, badge de rôle, onglet actif Android), texte `action`. `text-disabled` : contrôles désactivés.

Le fond sombre `bg` (#0B1622) est un bleu presque noir, pas un noir pur : moins de fatigue visuelle, et les cartes `surface` s'en détachent. En thème sombre, le menu passe en #0F1D2C : un bleu presque noir, à peine plus clair que le fond. Il ne doit jamais être plus clair que le contenu, sinon il attire l'œil à la place des données. Il est séparé du fond par `nav-border`.

## Typographie

Space Grotesk (`display`) pour les titres `h1` à `h3`, Inter (`sans`) pour tout le reste : `body`, `body-sm` pour les tableaux, `label` pour les boutons et libellés, `caption` pour les mentions. Les deux sont chargées depuis Google Fonts. Sur Android, Inter est embarquée dans l'application. Les nombres dans les tableaux utilisent les chiffres tabulaires.

## Espacements, arrondis, ombres

- Grille de 4 px : `space-1` à `space-8`. Padding d'une carte : `space-4` ; écart entre sections : `space-8`.
- `radius-sm` pour les champs, `radius-md` pour les boutons, `radius-lg` pour les cartes, `radius-full` pour les badges.
- Cartes : bordure `border`, sans ombre. `shadow-md` seulement pour ce qui flotte (menus déroulants, fenêtres). En thème sombre, on distingue les niveaux par `surface` et `border`.

## Mise en page

| Zone | Règle |
| --- | --- |
| Menu latéral | `sidebar-width` (240 px), fond `nav-bg`, logo blanc en haut, une entrée par écran du rôle (Tableau de bord en premier), icône Lucide + libellé ; « Mon compte » toujours en bas du menu, pour tous les rôles |
| Entrée active | fond `nav-active-bg`, texte `nav-text-active`, trait `nav-indicator` de 3 px à gauche |
| Barre du haut | `topbar-height` (64 px), fond `surface`, bordure basse `border` : contexte à gauche (année et semestre, ou matricule pour l'étudiant) ; à droite, bouton de thème (lune en clair, soleil en sombre), nom en forme courte, « Se déconnecter » |
| Contenu | fond `bg`, padding `space-8`, largeur max `content-max` (1200 px), grille de 12 colonnes, écart `space-6` |

## Comportement responsive

- **Bureau (≥ 1024 px)** : menu ouvert, contenu sur 12 colonnes.
- **Tablette (640 à 1023 px)** : menu réduit aux icônes (72 px), libellés en info-bulle.
- **Mobile (< 640 px)** : menu masqué, ouvert par un bouton dans la barre du haut ; contenu sur une colonne ; les tableaux larges défilent horizontalement dans leur cadre, la première colonne reste visible.
- **Android** : on suit Material 3 (barre de navigation en bas pour l'espace étudiant), avec les mêmes tokens.

## Styles des composants

| Composant | Style |
| --- | --- |
| Bouton principal | fond `action`, texte `on-action`, `radius-md`, hauteur `control-height` |
| Bouton secondaire | fond transparent, bordure et texte `action` |
| Bouton danger | fond `danger`, texte blanc ; seulement pour une action irréversible (rejeter un dossier), toujours suivie d'une confirmation |
| Bouton discret | texte `action`, sans fond ni bordure (Annuler, Retour) |
| Champ | fond `surface`, bordure `border`, `radius-sm` ; au focus, bordure `action` + anneau `focus-ring` ; en erreur, bordure `danger` + message sous le champ |
| Tableau | en-tête `body-sm` gras sur `bg`, collant ; séparateurs `border`, pas de lignes alternées ; lignes `row-height` ; nombres alignés à droite |
| Tableau éditable (saisie des notes) | champs numériques dans les cellules, erreur sur la cellule, enregistrement en brouillon visible |
| Carte | fond `surface`, bordure `border`, `radius-lg`, padding `space-4` |
| Carte de chiffre clé | libellé `caption` en `text-muted`, chiffre `h2` en `ink` |
| Badge de statut | `radius-full`, fond `*-bg`, texte de la couleur du statut, libellé toujours présent |
| Fenêtre de confirmation | `surface`, `shadow-md`, titre qui nomme l'action, motif obligatoire pour un rejet |
| Alerte | bandeau `*-bg` avec icône Lucide et texte de la couleur du statut |
| Dépôt de fichier | zone en pointillés `border`, formats et taille maximale écrits dedans, liste des fichiers déposés avec leur statut |
| Formulaire en étapes | indicateur d'étapes en haut, une étape par écran, bouton principal « Continuer » |
| État vide | icône Lucide, une phrase qui explique, l'action pour commencer |
| Onglets | onglet actif souligné `action` ; utilisés pour les composantes CC / TP / SN / Rattrapage et dans le dossier étudiant |
| Import de fichier | dépôt de fichier, puis aperçu des lignes ; chaque ligne en erreur est marquée `danger` avec la raison ; rien n'est importé avant la confirmation |
| Historique | liste chronologique : date en `caption`, auteur, action ; pour une note corrigée : ancienne valeur barrée, nouvelle valeur, motif |
| Code à partager | valeur en grand (`h2`, chiffres tabulaires), bouton secondaire « Copier », dates de validité dessous |
| Période | badge Ouverte (`success`) ou Fermée (neutre `border` / `text-muted`), dates de début et de fin |
| Fil d'Ariane | en haut du contenu, au-dessus du titre, quand l'écran dépend d'un choix fait avant (affectation, dossier) : lien vers la liste, « › », élément courant en `text-muted` ; il remplace tout sélecteur qui répéterait la même information |
| Pagination | sous chaque liste partielle : « 1 à 6 sur 14 » à gauche, boutons « Précédent » / « Suivant » à droite (désactivé en `text-disabled`) ; jamais de liste coupée sans pagination |
| Bouton de thème | bouton icône de 40 px dans la barre du haut, `border` et `text-muted`, libellé accessible « Passer au thème sombre / clair » ; le choix détaillé (Clair, Sombre, Système) est dans « Mon compte » |
| Sélecteur segmenté | 2 à 4 options exclusives (thème) : fond `neutral-bg`, option choisie en `surface` avec `shadow-sm` sur le web, en `action` + `on-action` sur Android |
| Aperçu de pièce | pièce ouverte dans un cadre `neutral-bg` avec zoom et plein écran ; dessous, avis Conforme / Non conforme (boutons radio) et motif visible par le candidat, bouton « Enregistrer l'avis » |
| Barre d'onglets Android | 3 onglets en bas (Notes, Documents, Profil), icône dans une pastille `action-subtle` pour l'onglet actif, libellé toujours visible |
| Liste dans une alerte | 3 éléments au plus ; au-delà, « et N autres · Voir tout » qui renvoie à la liste complète |
| Confirmation irréversible | fenêtre de confirmation qui récapitule les conséquences chiffrées, bouton danger nommant l'action (« Clôturer l'année 2026-2027 ») |

## Inventaire : écrans et composants

Un écran par fonctionnalité du référentiel (F01 à F24), regroupés par rôle.

| Écran | Rôle | Fonct. | Composants |
| --- | --- | --- | --- |
| Connexion, changement de mot de passe | Tous | F01 | champ, champ mot de passe, bouton principal, alerte d'erreur |
| Création de compte candidat | Candidat | F06 | champ « code d'accès », formulaire, alerte (code refusé, période fermée) |
| Dépôt du dossier | Candidat | F06 | formulaire en étapes, dépôt de fichier, badge de statut, historique |
| Code d'accès de la vague | Scolarité | F19 | carte avec le code en grand + bouton Copier, dates de validité, bouton « Désactiver et régénérer » |
| Examen des dossiers | Scolarité | F07, F08 | tableau filtrable, badge, fenêtre de confirmation avec motif |
| Import des étudiants existants | Scolarité | F20 | dépôt de fichier CSV, aperçu en tableau, rapport d'erreurs ligne par ligne, confirmation |
| Dossier étudiant | Scolarité | F24 | en-tête d'identité avec photo, onglets (pièces, inscriptions, notes, décisions), historique |
| Sections et placement | Scolarité | F04 | tableau, liste déroulante, sélection multiple |
| Périodes | Scolarité | F18 | liste des périodes avec badge Ouverte / Fermée, sélecteur de dates, interrupteur |
| Inscription | Étudiant | F09 | liste des EC regroupés par UE, EC en dette signalés, récapitulatif, bouton de confirmation |
| Mes affectations | Enseignant | F10 | une carte par affectation (EC, UE, classe ou groupe, rôle), état de chaque composante, avancement, bouton d'action |
| Saisie des notes et du rattrapage | Enseignant | F10, F11, F21 | fil d'Ariane, tableau éditable, onglets CC / TP / SN / Rattrapage, pagination, bouton « Soumettre » |
| Publication et correction des notes | Scolarité | F11, F12 | tableau, badge de statut de la note, fenêtre de correction avec motif, historique |
| Clôture du semestre et de l'année | Scolarité | F22 | récapitulatif chiffré (admis, dettes, redoublants), fenêtre de confirmation irréversible |
| Mes notes, relevé, attestation | Étudiant | F14, F23 | cartes par UE (code, crédits, EC), badges de décision, boutons de téléchargement |
| Année, structure, affectations | Administrateur | F03, F05, F17 | tableaux, formulaires en fenêtre, listes déroulantes |
| Comptes du personnel | Administrateur | F02 | tableau, formulaire en fenêtre, bouton « Réinitialiser le mot de passe » avec confirmation |
| Tableaux de bord | Tous | F15 | cartes de chiffres clés, liste de tâches, état vide |
| Mon compte | Tous | F01 | informations en lecture seule, changement du mot de passe (alerte si provisoire), sélecteur de thème |
| Application Android | Étudiant | F16 | Connexion (avec l'adresse du serveur), Mes notes, Mes documents, Profil ; barre d'onglets en bas ; pas d'inscription, qui se fait sur le web |

## Documents PDF

Le relevé de notes et l'attestation de scolarité partagent un même gabarit A4, pensé pour une impression en noir et blanc :

- en-tête : logo thème clair et nom de l'établissement à gauche, titre du document à droite ;
- bloc d'identité : nom, matricule, filière, niveau, année académique (photo sur le relevé) ;
- corps : relevé = tableau des EC regroupés par UE (notes par composante, moyennes, crédits), puis total des crédits, dettes et décision ; attestation = un paragraphe qui atteste l'inscription de l'année ;
- pied : date d'édition et mention « Document généré par SIGIS, sans valeur officielle » ;
- Inter en 10 à 11 pt, filets gris fins, aucun aplat de couleur.

## Ton et rédaction

- **Vouvoiement** partout : « Votre dossier a été validé. »
- Phrases courtes et concrètes, sans jargon technique. Boutons à l'infinitif qui nomment l'action : « Soumettre les notes », « Télécharger le relevé ».
- **Dates** : « 7 déc. 2026 » ; avec heure : « 7 déc. 2026, 14 h 30 ».
- **Notes** : virgule décimale et deux décimales, « 13,20 / 20 ». **Crédits** : « 6 crédits ».
- **Messages d'erreur** : ce qui ne va pas, puis comment corriger. « La note doit être comprise entre 0 et 20. »
- **Noms de personnes** : au Cameroun, un nom complet a souvent 3 ou 4 éléments. Deux formes, jamais d'autre :
  - *forme complète*, `NOMS Prénoms` (noms en capitales) : tableaux de notes, listes de dossiers, en-tête d'un dossier, relevés, attestations, profil. On ne tronque jamais : la cellule passe à la ligne, et le matricule à côté lève toute ambiguïté.
  - *forme courte*, `Prénom NOM` (premier prénom, premier nom) : barre du haut, salutations, pastille d'initiales.
  - Les formulaires ont deux champs, « Nom(s) » et « Prénom(s) », qui acceptent plusieurs mots.
- **Vocabulaire pédagogique** : celui du programme officiel. « UE » pour l'unité qui porte les crédits, « EC » pour ses éléments constitutifs, toujours avec leur code (UE IT12, EC IT121 Optique). Jamais « module » ni « matière ». Une UE n'a pas d'intitulé officiel : on l'affiche par son code et ses crédits, et ses EC par leur intitulé.

## Accessibilité et états

Niveau visé : WCAG 2.2 AA. Toutes les paires de ce système ont été vérifiées dans les deux thèmes : texte normal ≥ 4,5:1, grands textes et éléments graphiques ≥ 3:1.

| État | Règle |
| --- | --- |
| Normal | fond `action`, texte `on-action` |
| Survol, pressé | fond `action-hover` |
| Focus clavier | anneau `focus-ring` de 3 px, décalé de 2 px, sur tout élément interactif |
| Désactivé | 40 % d'opacité, curseur interdit, non focusable |
| Chargement | libellé conservé + indicateur, bouton non cliquable |
| Erreur de champ | bordure et message en `danger` sous le champ, texte explicite |

Cible tactile minimale : `control-height` (44 px).

## Icônes

Une seule bibliothèque : **Lucide** (trait de 2 px, coins arrondis), sur le web (lucide-react) comme sur Android. Tailles : 16 px dans le texte et les tableaux, 20 px dans le menu et les boutons. Les icônes prennent la couleur du texte qu'elles accompagnent. Une icône seule porte toujours un libellé accessible.

## À faire, à éviter

- À faire : passer par un token pour chaque valeur ; prévoir les deux thèmes et tous les états ; écrire un libellé sur chaque statut.
- À éviter : une couleur ou une taille écrite en dur ; le turquoise `brand` pour du texte courant ; la tuile du logo dans l'interface ; des ombres sur les cartes ; plus d'une action principale par écran ; une suppression sans confirmation.

## Composants de base

SIGIS ne réinvente pas ses composants : il habille une bibliothèque existante avec ces tokens.

- **Web** : shadcn/ui sur Tailwind, les tokens branchés en variables CSS.
- **Android** : Material 3, les tokens branchés dans `colors.xml` (clair) et `values-night/colors.xml` (sombre).

## Consignes pour les agents IA

1. Lire ce README et `tokens.json` avant de créer ou modifier un écran.
2. N'utiliser que des tokens : aucune couleur, taille, marge ou arrondi en dur.
3. Partir des composants shadcn/ui (web) ou Material 3 (Android) ; ne pas créer un composant qui existe déjà.
4. Construire chaque écran dans le cadre d'application (menu, barre du haut, contenu) et selon l'inventaire ci-dessus.
5. Livrer tous les états (vide, chargement, erreur, désactivé) et les deux thèmes.
6. Rédiger les textes selon « Ton et rédaction ».
7. En cas de doute, choisir la solution la plus sobre et le signaler.
