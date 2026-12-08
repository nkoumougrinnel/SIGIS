/**
 * Types des ressources de l'API (docs/api.md), déclarés une seule fois.
 *
 * Quand api.md ne donne que la liste des champs (« 200 libelle, dates, statut »),
 * la forme exacte est déduite du diagramme de classes (docs/uml/02-classes.md).
 * Les champs marqués « hors contrat » sont demandés par une maquette mais absents
 * d'api.md : ils sont optionnels, et l'écran reste correct sans eux.
 */

// --- Structure (F03, F17, F18) ---------------------------------------------

export type StatutAnnee = "PREPARATION" | "ACTIVE" | "CLOTUREE";

/** GET /annees/ (liste paginée, comme toutes les listes du backend). */
export type Annee = {
  id: number;
  libelle: string;
  date_debut: string;
  date_fin: string;
  statut: StatutAnnee;
  statut_libelle?: string;
};

export type CodeSpecialite = "TC" | "IR" | "RC" | "RT";

/** GET /specialites/ */
export type Specialite = { id: number; code: CodeSpecialite; nom: string };

export type TypeComposante = "CC" | "TP" | "SN" | "NOTE";
export type Composante = { type: TypeComposante; poids: number };

export type EC = {
  id: number;
  code: string;
  intitule: string;
  note_minimale: number;
  heures_cm?: number;
  heures_td?: number;
  heures_tp?: number;
  composantes: Composante[];
};

export type CategorieUE = "FONDAMENTALE" | "OPTIONNELLE" | "TRANSVERSALE";

/** GET /ues/?semestre=&specialite= */
export type UE = {
  id: number;
  code: string;
  semestre: number;
  niveau?: number;
  specialite: CodeSpecialite;
  categorie: CategorieUE;
  credits: number;
  valide_a: number;
  ecs: EC[];
};

/** GET /parametres/ : {cle: valeur}, valeurs en texte (forme du backend, non précisée par api.md). */
export type Parametres = Record<string, string>;

export type TypePeriode = "ADMISSION" | "INSCRIPTION" | "SAISIE" | "RATTRAPAGE";

/** GET /periodes/ */
export type Periode = {
  id: number;
  annee?: number;
  type: TypePeriode;
  type_libelle?: string;
  semestre: number | null;
  debut: string;
  fin: string;
  ouverte: boolean;
};

// --- Sections et affectations (F04, F05) -----------------------------------

export type TypeSection = "CLASSE" | "GROUPE_TP";

/** GET /sections/ */
export type Section = {
  id: number;
  annee: number;
  niveau: number;
  specialite: CodeSpecialite;
  type: TypeSection;
  nom: string;
  /** « ITT1 · A » */
  libelle: string;
};

export type Intervention = "CLASSE" | "TP";

/** Personne réduite à ce qu'une liste affiche. */
export type PersonneResume = { id: number; nom_complet: string };

/** GET /affectations/ */
export type Affectation = {
  id: number;
  enseignant: PersonneResume;
  ec: { id: number; code: string; intitule: string; composantes: Composante[] };
  ue: string;
  section: { id: number; libelle: string; niveau: number; type: TypeSection };
  intervention: Intervention;
  annee?: string;
};

export type StatutNote = "BROUILLON" | "SOUMISE" | "PUBLIEE";
export type TypeNote = "CC" | "TP" | "SN" | "RATTRAPAGE" | "NOTE";

/** GET /affectations/moi/ (liste non paginée, lot 4). */
export type MonAffectation = {
  id: number;
  ec: { id: number; code: string; intitule: string };
  ue: string;
  semestre: number;
  section: string;
  section_id: number;
  intervention: Intervention;
  effectif: number;
  /** RATTRAPAGE n'apparaît que s'il y a des éligibles, avec son propre effectif (lot 5). */
  composantes: Partial<Record<TypeNote, { statut: StatutNote | null; saisies: number; effectif?: number }>>;
  derniere_modification: string | null;
};

// --- Notes (F10, F11, F12, F21) --------------------------------------------

export type LigneSaisie = {
  ligne: number;
  matricule: string;
  nom: string;
  valeur: number | null;
  absent: boolean;
  statut: StatutNote | null;
};

/** GET /affectations/{id}/notes/?type= ; PUT et soumettre renvoient la feuille à jour. */
export type FeuilleSaisie = {
  affectation: number;
  type: TypeNote;
  ec: { id: number; code: string; intitule: string; ue: string };
  section: string;
  periode: { ouverte: boolean; debut: string | null; fin: string | null };
  /** Poids par composante : { CC: 30, SN: 70 }. */
  ponderation: Partial<Record<TypeComposante, number>>;
  note_minimale: number | null;
  statut: StatutNote | null;
  effectif: number;
  saisies: number;
  lignes: LigneSaisie[];
};

/** PUT /affectations/{id}/notes/ */
export type EnregistrementNotes = {
  type: TypeNote;
  notes: { ligne: number; valeur: number | null; absent: boolean }[];
};

/** GET /notes/a-publier/ (liste non paginée). */
export type ComposanteAPublier = {
  ec: { id: number; code: string; intitule: string; ue: string };
  section: { id: number; libelle: string };
  type: TypeNote;
  soumise_le: string | null;
  enseignant: string | null;
};

/** GET /notes/{id}/historique/ */
export type CorrectionNote = {
  id: number;
  ancienne_valeur: number | null;
  ancien_absent: boolean;
  nouvelle_valeur: number | null;
  nouvel_absent: boolean;
  motif: string;
  auteur: string;
  le: string;
};

// --- Admission (F06, F07, F08, F19) : formes du backend (lot 3) ----------------

export type StatutCandidature = "BROUILLON" | "SOUMIS" | "EN_EXAMEN" | "COMPLEMENT_DEMANDE" | "VALIDE" | "REJETE";
export type AvisPiece = "A_VERIFIER" | "CONFORME" | "NON_CONFORME";

/** Pièce du dossier. Types attendus : paramètre « pieces_obligatoires » (ex. PIECE_IDENTITE, PHOTO). */
export type Piece = {
  id: number;
  type: string;
  nom_original: string;
  taille: number | null;
  avis: AvisPiece;
  avis_libelle?: string;
  motif: string;
  deposee_le: string;
};

/** GET /admission/vague/ (public) ; annee et fin à null sans vague en cours. */
export type VaguePublique = { annee: string | null; ouverte: boolean; fin: string | null };

/** GET /admission/vague/code/ ; PATCH hors contrat : debut, fin, active. */
export type CodeVague = {
  id: number;
  annee: number;
  annee_libelle: string;
  code: string;
  debut: string;
  fin: string;
  active: boolean;
  ouverte: boolean;
};

/** GET /candidatures/ (liste paginée, recherche ?q=, filtre ?statut=). */
export type CandidatureResume = {
  id: number;
  nom_complet: string;
  date_naissance: string;
  statut: StatutCandidature;
  soumise_le: string | null;
  nb_pieces: number;
  nb_conformes: number;
  nb_attendues: number;
};

/** GET /candidatures/moi/ */
export type MaCandidature = {
  id: number;
  nom: string;
  prenoms: string;
  nom_complet: string;
  email: string;
  telephone: string;
  date_naissance: string;
  annee: string;
  statut: StatutCandidature;
  statut_libelle?: string;
  motif: string;
  soumise_le: string | null;
  matricule: string | null;
  pieces_attendues: string[];
  pieces: Piece[];
};

/** GET /candidatures/{id}/ : même dossier, avec l'historique des changements de statut. */
export type Candidature = MaCandidature & {
  historique: { le: string; statut: StatutCandidature; par: string | null }[];
};

/** POST /candidatures/{id}/valider/ */
export type ResultatValidation = {
  etudiant: { id: number; matricule: string; nom: string; prenoms: string };
  inscription: { id: number; statut: StatutInscription; niveau: number };
};

/** Élément d'historique générique (affichage). */
export type EvenementHistorique = { le: string; auteur: string; action: string };

// --- Étudiants et inscriptions (F04, F09, F20, F24) -------------------------

export type StatutInscription = "PROPOSEE" | "CONFIRMEE" | "VALIDEE";
export type Decision = "ADMIS" | "ADMIS_AVEC_DETTE" | "REDOUBLE";

export type InscriptionResume = {
  id: number;
  annee: string;
  niveau: number;
  specialite: CodeSpecialite | null;
  classe: string | null;
  groupe_tp: string | null;
  statut: StatutInscription;
  decision: Decision | null;
  nb_ecs?: number;
  nb_ecs_en_dette?: number;
};

/** GET /etudiants/ (liste paginée, ?q=&niveau=&section=). */
export type EtudiantResume = {
  id: number;
  matricule: string;
  nom: string;
  prenoms: string;
  nom_complet: string;
  email: string;
  /** Inscription de l'année active, sinon la plus récente. */
  inscription: InscriptionResume | null;
};

/** Note publiée à corriger (F12), tirée des résultats du dossier étudiant. */
export type NoteACorriger = { id: number; ec: string; intitule: string; type: TypeNote; valeur: number | null; absent: boolean };

/** GET /etudiants/{id}/ : identité, pièces, inscriptions, résultats, historique. */
export type DossierEtudiant = EtudiantResume & {
  telephone: string;
  date_naissance: string;
  actif: boolean;
  pieces: { id: number; type: string; avis: AvisPiece; motif: string }[];
  inscriptions: InscriptionResume[];
  historique: { le: string; inscription: number; action: string; statut: StatutInscription; niveau: number; par: string | null }[];
  /** Lot 4 : résultats de l'inscription courante, un élément par semestre (notes publiées, avec leurs identifiants). */
  resultats: Resultats[];
};

type InscriptionBase = {
  id: number;
  statut: StatutInscription;
  statut_libelle: string;
  annee: string;
  annee_id: number;
  niveau: number;
  specialite: CodeSpecialite | null;
  /** Nom de la section (« A », « G2 ») ou null si non placé. */
  classe: string | null;
  classe_id: number | null;
  groupe_tp: string | null;
  groupe_tp_id: number | null;
  decision: Decision | null;
};

/** GET /inscriptions/ (paginée, ?annee=&statut=&niveau=&q=). */
export type Inscription = InscriptionBase & { matricule: string; nom_complet: string };

/** GET /inscriptions/moi/courante/, PATCH /inscriptions/{id}/, POST …/valider/ */
export type MonInscription = InscriptionBase & {
  ues: {
    code: string;
    semestre: number;
    specialite: CodeSpecialite;
    categorie: CategorieUE;
    credits: number;
    valide_a: number;
    en_dette: boolean;
    ecs: { ligne: number; id: number; code: string; intitule: string; en_dette: boolean }[];
  }[];
};

/** POST /etudiants/import/ : rapport ligne par ligne ; à la confirmation, un mot de passe provisoire par ligne. */
export type RapportImport = {
  apercu: boolean;
  annee: string;
  lignes: {
    ligne: number;
    matricule: string;
    nom_complet: string;
    valide: boolean;
    erreurs: string[];
    mot_de_passe_provisoire?: string;
  }[];
  valides: number;
  en_erreur: number;
};

// --- Résultats (F13, F14, F22, F23) ---------------------------------------

/** GET /etudiants/moi/resultats/?annee=&semestre= (sans semestre : le serveur choisit) ; aussi chaque élément de « resultats » du dossier étudiant. */
export type Resultats = {
  semestre: number;
  annee?: string;
  moyenne: number | null;
  credits: { acquis: number; total: number };
  ues: {
    code: string;
    credits: number;
    valide_a: number;
    /** Toutes les notes de l'UE sont publiées (dossier étudiant). */
    complete?: boolean;
    moyenne: number | null;
    validee: boolean;
    credits_acquis?: number;
    ecs: {
      code: string;
      intitule: string;
      moyenne: number | null;
      rattrapage: boolean;
      note_minimale?: number | null;
      en_dette?: boolean;
      /** Notes publiées par composante, avec leur identifiant (dossier étudiant, F12). */
      notes?: Partial<Record<TypeNote, { id: number; valeur: number | null; absent: boolean }>>;
      /** Hors contrat (maquette Mes-notes : « Algèbre 1 · compensé »), calculé par le serveur. */
      compense?: boolean;
    }[];
  }[];
  rattrapage: { debut: string | null; fin: string | null; ecs: string[] } | null;
  decision: Decision | null;
  /** Lot 6 (GET /etudiants/moi/resultats/ et /etudiants/{id}/resultats/) ; absents des éléments du dossier étudiant. */
  niveau?: number;
  specialite?: CodeSpecialite;
  classe?: string | null;
  /** Les deux semestres du niveau. */
  semestres?: number[];
};

/** GET /annees/{id}/cloture/apercu/ (lot 5) : rien n'est écrit. */
export type ApercuCloture = {
  annee: string;
  annee_suivante: string | null;
  admis: number;
  admis_avec_dette: number;
  redoublants: number;
  passages_refuses: number;
  inscriptions_a_creer: number;
  inscriptions_non_validees: number;
  /** Raisons qui font refuser la clôture (409) : annee_non_active, notes_non_publiees, rattrapage_non_termine, annee_suivante_absente. */
  bloquants: { code: string; detail: string }[];
  etudiants: {
    matricule: string;
    nom_complet: string;
    niveau: number;
    credits: number;
    decision: Decision;
    /** null : cycle terminé. */
    niveau_suivant: number | null;
    passage_refuse: boolean;
    dettes: string[];
  }[];
};

/** POST /annees/{id}/cloturer/ */
export type BilanCloture = {
  annee: string;
  statut: StatutAnnee;
  annee_suivante: string;
  admis: number;
  admis_avec_dette: number;
  redoublants: number;
  passages_refuses: number;
  inscriptions_creees: number;
};

// --- Tableau de bord (F15) -------------------------------------------------

/** GET /tableau-de-bord/ (lot 6) ; dates du calendrier au format AAAA-MM-JJ. */
export type TableauDeBord = {
  role?: string;
  annee?: string | null;
  indicateurs: { libelle: string; valeur: string | number | null }[];
  taches: {
    titre: string;
    detail: string;
    statut: { libelle: string; ton: "neutre" | "succes" | "attente" | "danger" };
    lien: { libelle: string; chemin: string };
  }[];
  calendrier: { libelle: string; debut: string | null; fin: string | null }[];
};
