import type {
  AvisPiece,
  CategorieUE,
  Decision,
  Intervention,
  StatutAnnee,
  StatutCandidature,
  StatutInscription,
  StatutNote,
  TypeNote,
  TypePeriode,
} from "./types";

/** Ton d'un badge (variantes de components/ui/badge). */
export type Ton = "neutre" | "succes" | "attente" | "danger" | "selection";
type Libelle = { libelle: string; ton: Ton };

// Couleurs des statuts : design system, « Couleurs » (succès, attente, danger, neutre).

export const STATUT_ANNEE: Record<StatutAnnee, Libelle> = {
  PREPARATION: { libelle: "En préparation", ton: "neutre" },
  ACTIVE: { libelle: "Active", ton: "succes" },
  CLOTUREE: { libelle: "Clôturée", ton: "selection" },
};

export const STATUT_CANDIDATURE: Record<StatutCandidature, Libelle> = {
  BROUILLON: { libelle: "Brouillon", ton: "neutre" },
  SOUMIS: { libelle: "Soumis", ton: "neutre" },
  EN_EXAMEN: { libelle: "En examen", ton: "attente" },
  COMPLEMENT_DEMANDE: { libelle: "Complément demandé", ton: "attente" },
  VALIDE: { libelle: "Validé", ton: "succes" },
  REJETE: { libelle: "Rejeté", ton: "danger" },
};

export const AVIS_PIECE: Record<AvisPiece, Libelle> = {
  A_VERIFIER: { libelle: "À vérifier", ton: "neutre" },
  CONFORME: { libelle: "Conforme", ton: "succes" },
  NON_CONFORME: { libelle: "Non conforme", ton: "danger" },
};

export const STATUT_NOTE: Record<StatutNote, Libelle> = {
  BROUILLON: { libelle: "brouillon", ton: "attente" },
  SOUMISE: { libelle: "soumise", ton: "succes" },
  PUBLIEE: { libelle: "publiée", ton: "succes" },
};

export const STATUT_INSCRIPTION: Record<StatutInscription, Libelle> = {
  PROPOSEE: { libelle: "Proposée", ton: "neutre" },
  CONFIRMEE: { libelle: "Confirmée", ton: "attente" },
  VALIDEE: { libelle: "Validée", ton: "succes" },
};

export const DECISION: Record<Decision, Libelle> = {
  ADMIS: { libelle: "Admis", ton: "succes" },
  ADMIS_AVEC_DETTE: { libelle: "Admis avec dette", ton: "attente" },
  REDOUBLE: { libelle: "Redouble", ton: "danger" },
};

export const TYPE_PERIODE: Record<TypePeriode, string> = {
  ADMISSION: "Admission",
  INSCRIPTION: "Inscriptions",
  SAISIE: "Saisie des notes",
  RATTRAPAGE: "Rattrapage",
};

export const TYPE_NOTE: Record<TypeNote, string> = {
  CC: "CC",
  TP: "TP",
  SN: "SN",
  RATTRAPAGE: "Rattrapage",
  NOTE: "Note unique",
};

export const INTERVENTION: Record<Intervention, { libelle: string; detail: string }> = {
  CLASSE: { libelle: "Titulaire", detail: "Titulaire (CM, TD, CC, SN)" },
  TP: { libelle: "Encadrant de TP", detail: "Encadrant de TP" },
};

export const CATEGORIE_UE: Record<CategorieUE, string> = {
  FONDAMENTALE: "fondamentale",
  OPTIONNELLE: "optionnelle",
  TRANSVERSALE: "transversale",
};

/** Types de pièces du paramètre « pieces_obligatoires » ; un type inconnu s'affiche tel quel. */
const TYPES_PIECES: Record<string, string> = {
  PIECE_IDENTITE: "Pièce d'identité",
  ACTE_NAISSANCE: "Acte de naissance",
  DIPLOME: "Diplôme d'accès",
  PHOTO: "Photo d'identité",
};
export function libellePiece(type: string): string {
  return TYPES_PIECES[type] ?? type.charAt(0) + type.slice(1).toLowerCase().replace(/_/g, " ");
}

/** Événement d'historique d'un dossier, d'après le statut atteint (GET /candidatures/{id}/). */
export const EVENEMENT_CANDIDATURE: Record<StatutCandidature, string> = {
  BROUILLON: "Compte créé, dossier en brouillon",
  SOUMIS: "Dossier soumis",
  EN_EXAMEN: "Examen commencé",
  COMPLEMENT_DEMANDE: "Complément demandé",
  VALIDE: "Dossier validé",
  REJETE: "Dossier rejeté",
};
