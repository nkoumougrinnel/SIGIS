/**
 * Données d'exemple de la simulation, cohérentes avec les maquettes (docs/maquettes)
 * et le programme officiel ITT (data/programmes_itt.json). Gardées en mémoire :
 * un rechargement de la page remet tout à zéro.
 *
 * La simulation tient le rôle du serveur : elle renvoie des moyennes, crédits et
 * décisions écrits ici à la main. Elle ne recalcule rien (RG-VAL-10 reste au serveur).
 */
import type {
  Annee,
  AvisPiece,
  CodeSpecialite,
  Decision,
  EvenementHistorique,
  Intervention,
  Parametres,
  Periode,
  Resultats,
  Section,
  StatutCandidature,
  StatutInscription,
  StatutNote,
  TypeNote,
  UE,
} from "@/lib/types";
import type { Role } from "@/lib/session";
import { PROGRAMMES } from "./programme";

// --- Utilisateurs ------------------------------------------------------------

export type UtilisateurSim = {
  id: number;
  email: string;
  nom: string;
  prenoms: string;
  telephone: string;
  role: Role;
  actif: boolean;
  mdp_provisoire: boolean;
  mot_de_passe: string;
  date_creation: string;
  /** Étudiant : son matricule (identifiant de connexion). */
  matricule?: string;
};

export const MOT_DE_PASSE_DEMO = "Demo-SIGIS-2026"; // comme seed_demo du backend

const LIBELLES_ROLE: Record<Role, string> = {
  CANDIDAT: "Candidat",
  ETUDIANT: "Étudiant",
  ENSEIGNANT: "Enseignant",
  SCOLARITE: "Scolarité",
  ADMIN: "Administrateur",
};
export const libelleRole = (role: Role) => LIBELLES_ROLE[role];

/** « NOMS Prénoms » */
export const nomComplet = (u: { nom: string; prenoms: string }) => `${u.nom} ${u.prenoms}`;
/** « Prénom NOM » (premier prénom, premier nom). */
export const nomCourt = (u: { nom: string; prenoms: string }) => `${u.prenoms.split(" ")[0]} ${u.nom.split(" ")[0]}`;

function personnel(id: number, prenoms: string, nom: string, role: Role, extra: Partial<UtilisateurSim> = {}): UtilisateurSim {
  const email = `${prenoms.split(" ")[0]}.${nom.split(" ")[0]}@supptic.cm`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
  return {
    id,
    email,
    nom,
    prenoms,
    telephone: "",
    role,
    actif: true,
    mdp_provisoire: false,
    mot_de_passe: MOT_DE_PASSE_DEMO,
    date_creation: "2026-09-01T09:00:00+01:00",
    ...extra,
  };
}

export const utilisateurs: UtilisateurSim[] = [
  personnel(1, "Éric", "MANGA", "ADMIN"),
  personnel(2, "Ruth", "BIYONG", "SCOLARITE"),
  personnel(3, "Paul", "NDONGO", "ENSEIGNANT"),
  personnel(4, "Carine", "EBODE", "ENSEIGNANT", { mdp_provisoire: true }),
  personnel(5, "Joseph", "ATEBA", "ENSEIGNANT"),
  personnel(6, "Sylvie", "ONDOA", "ENSEIGNANT"),
  personnel(7, "Alain", "FOUDA", "ENSEIGNANT", { actif: false }),
  personnel(8, "Hélène", "MBIDA", "ENSEIGNANT"),
  personnel(9, "Roger", "ESSONO", "ENSEIGNANT"),
  personnel(10, "Bernard", "TCHINDA", "ENSEIGNANT"),
  personnel(11, "Florence", "NGO MBE", "ENSEIGNANT"),
  personnel(12, "Martin", "ABENA", "SCOLARITE"),
  personnel(13, "Odile", "MEBENGA", "ADMIN"),
];

// --- Année, périodes, structure ------------------------------------------------

export const annees: Annee[] = [
  { id: 3, libelle: "2027-2028", date_debut: "2027-09-13", date_fin: "2028-07-14", statut: "PREPARATION" },
  { id: 2, libelle: "2026-2027", date_debut: "2026-09-14", date_fin: "2027-07-16", statut: "ACTIVE" },
  { id: 1, libelle: "2025-2026", date_debut: "2025-09-15", date_fin: "2026-07-17", statut: "CLOTUREE" },
];
export const ANNEE_ACTIVE = 2;

export const periodes: Periode[] = [
  { id: 1, type: "ADMISSION", semestre: null, debut: "2026-11-23T08:00:00+01:00", fin: "2026-12-31T23:59:00+01:00", ouverte: true },
  { id: 2, type: "INSCRIPTION", semestre: 1, debut: "2026-09-14T08:00:00+01:00", fin: "2026-10-09T23:59:00+01:00", ouverte: false },
  { id: 3, type: "SAISIE", semestre: 1, debut: "2026-11-16T08:00:00+01:00", fin: "2026-12-18T23:59:00+01:00", ouverte: true },
  { id: 4, type: "RATTRAPAGE", semestre: 1, debut: "2027-01-12T08:00:00+01:00", fin: "2027-01-16T23:59:00+01:00", ouverte: false },
];

export const specialites: { id: number; code: CodeSpecialite; nom: string }[] = [
  { id: 1, code: "TC", nom: "Tronc commun" },
  { id: 2, code: "IR", nom: "Informatique et Réseaux" },
  { id: 3, code: "RC", nom: "Radiocommunications" },
  { id: 4, code: "RT", nom: "Réseaux et Télécoms" },
];

export const parametres: Parametres = {
  note_eliminatoire: "7.00",
  note_minimale_ec: "10.00",
  credits_semestre: "30",
  credits_annee: "60",
  credits_passage: "42",
  pieces_formats: "PDF,JPG,PNG",
  pieces_taille_max_mo: "5",
  pieces_obligatoires: "PIECE_IDENTITE,ACTE_NAISSANCE,DIPLOME,PHOTO",
  matricule_lettre: "T",
};

/** Programme complet, avec des identifiants stables. */
export const ues: UE[] = [];
{
  let idUe = 1;
  let idEc = 1;
  for (const programme of PROGRAMMES) {
    for (const ue of programme.ues) {
      ues.push({
        id: idUe++,
        code: ue.code,
        semestre: programme.semestre,
        niveau: Math.ceil(programme.semestre / 2),
        specialite: programme.specialite as CodeSpecialite,
        categorie: ue.categorie as UE["categorie"],
        credits: ue.credits,
        valide_a: ue.valide_a,
        ecs: ue.ecs.map((ec) => ({
          id: idEc++,
          code: ec.code,
          intitule: ec.intitule,
          note_minimale: ec.note_minimale,
          composantes: ec.composantes.map((c) => ({ type: c.type as "CC", poids: c.poids })),
        })),
      });
    }
  }
}

export function trouverEc(code: string) {
  for (const ue of ues) {
    const ec = ue.ecs.find((e) => e.code === code);
    if (ec) return { ue, ec };
  }
  return null;
}

// --- Sections ----------------------------------------------------------------

export const sections: Section[] = ([
  { id: 1, annee: 2, niveau: 1, specialite: "TC", type: "CLASSE", nom: "A" },
  { id: 2, annee: 2, niveau: 1, specialite: "TC", type: "CLASSE", nom: "B" },
  { id: 3, annee: 2, niveau: 1, specialite: "TC", type: "GROUPE_TP", nom: "G1" },
  { id: 4, annee: 2, niveau: 1, specialite: "TC", type: "GROUPE_TP", nom: "G2" },
  { id: 5, annee: 2, niveau: 1, specialite: "TC", type: "GROUPE_TP", nom: "G3" },
  { id: 6, annee: 2, niveau: 1, specialite: "TC", type: "GROUPE_TP", nom: "G4" },
  { id: 7, annee: 2, niveau: 2, specialite: "TC", type: "CLASSE", nom: "A" },
  { id: 8, annee: 2, niveau: 2, specialite: "TC", type: "GROUPE_TP", nom: "G1" },
  { id: 9, annee: 2, niveau: 2, specialite: "TC", type: "GROUPE_TP", nom: "G2" },
  { id: 10, annee: 2, niveau: 3, specialite: "IR", type: "CLASSE", nom: "IR" },
  { id: 11, annee: 2, niveau: 3, specialite: "IR", type: "GROUPE_TP", nom: "IR" },
] as Omit<Section, "libelle">[]).map((s) => ({ ...s, libelle: `ITT${s.niveau} · ${s.nom}` }));

/** « ITT1 · A », « ITT1 · Groupe de TP 2 » */
export function libelleSection(s: Section): string {
  const nom = s.type === "GROUPE_TP" && /^G\d$/.test(s.nom) ? `Groupe de TP ${s.nom.slice(1)}` : s.nom;
  return `ITT${s.niveau} · ${nom}`;
}

// --- Étudiants -----------------------------------------------------------------

export type EtudiantSim = {
  id: number;
  utilisateur: number | null;
  matricule: string;
  nom: string;
  prenoms: string;
  date_naissance: string;
  email: string;
  telephone: string;
  niveau: number;
  specialite: CodeSpecialite;
  classe: number | null;
  groupe_tp: number | null;
  inscription: { id: number; statut: StatutInscription; dettes: number };
  decision_precedente: Decision | null;
};

const NOMS = [
  "ABANDA", "ATANGANA", "BELINGA", "EKANI", "ETOUNDI", "MVOGO", "NANGA", "NGONO", "OMBGA", "OWONA",
  "ZANGA", "FOTSO", "TCHAMBA", "NJOYA", "EYENGA", "AWONO", "MBALLA", "ESSAMA", "NKOA", "AMOUGOU",
];
const NOMS2 = ["ONANA", "MBIDA", "NKOU", "ESSOMBA", "MANGA", "ABOLO", "EBALE", "ZE", "NDI", "AKONO", "MEKONGO", "BILOA"];
const PRENOMS = [
  "Arnaud Michel", "Brigitte Sandrine", "Cédric Junior", "Danielle Flore", "Emmanuel Patrick", "Françoise Mireille",
  "Gaël Steve", "Hortense Prisca", "Ismaël Cyrille", "Josiane Laure", "Kevin Hervé", "Larissa Carine",
  "Marcel Didier", "Nadège Murielle", "Olivier Samuel", "Pauline Christelle", "Rodrigue Yannick", "Sandra Estelle",
];
const LETTRES = "TKBFMGNRS";

/** Générateur pseudo-aléatoire déterministe (les mêmes données à chaque chargement). */
function graine(n: number) {
  let x = n * 9301 + 49297;
  return () => {
    x = (x * 9301 + 49297) % 233280;
    return x / 233280;
  };
}

export const etudiants: EtudiantSim[] = [];

function ajouterEtudiant(e: Omit<EtudiantSim, "id" | "inscription" | "decision_precedente" | "utilisateur"> & Partial<EtudiantSim>) {
  const id = etudiants.length + 1;
  etudiants.push({
    id,
    utilisateur: null,
    inscription: { id: 900 + id, statut: "VALIDEE", dettes: 0 },
    decision_precedente: null,
    ...e,
  });
}

// ITT1 · A (32 étudiants, groupes G1 et G2) : les six premiers sont ceux de la maquette de saisie.
const premiersA = [
  { matricule: "25T014", nom: "MBARGA ONANA", prenoms: "Aïcha Laure", date_naissance: "2006-05-21" },
  { matricule: "25K027", nom: "NDZANA MBALLA", prenoms: "Jean-Paul Cyrille", date_naissance: "2006-02-03" },
  { matricule: "25B031", nom: "ESSOMBA NKOU", prenoms: "Brice Arnaud", date_naissance: "2005-11-14" },
  { matricule: "25F008", nom: "FOUDA ATANGANA", prenoms: "Clarisse Josiane", date_naissance: "2006-08-30" },
  { matricule: "25M042", nom: "TCHOUA KAMGA", prenoms: "Yannick Steve", date_naissance: "2006-01-09" },
  { matricule: "25T019", nom: "NGO BAYIHA", prenoms: "Larissa Prisca", date_naissance: "2006-04-17" },
];

function remplirSection(nombre: number, niveau: number, specialite: CodeSpecialite, classe: number, groupes: number[], debutNumero: number, premiers: typeof premiersA = []) {
  const alea = graine(debutNumero);
  const anneeEntree = String(27 - niveau).padStart(2, "0");
  for (let i = 0; i < nombre; i++) {
    const fixe = premiers[i];
    const nom = fixe?.nom ?? `${NOMS[Math.floor(alea() * NOMS.length)]} ${NOMS2[Math.floor(alea() * NOMS2.length)]}`;
    const prenoms = fixe?.prenoms ?? PRENOMS[Math.floor(alea() * PRENOMS.length)];
    const matricule = fixe?.matricule ?? `${anneeEntree}${LETTRES[Math.floor(alea() * LETTRES.length)]}${String(debutNumero + i).padStart(3, "0")}`;
    ajouterEtudiant({
      matricule,
      nom,
      prenoms,
      date_naissance: fixe?.date_naissance ?? `200${4 + Math.floor(alea() * 3)}-0${1 + Math.floor(alea() * 9)}-1${Math.floor(alea() * 9)}`,
      email: `${prenoms.split(" ")[0]}.${nom.split(" ")[0]}${i}@etudiant.supptic.cm`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""),
      telephone: `6${Math.floor(alea() * 90000000 + 10000000)}`,
      niveau,
      specialite,
      classe,
      groupe_tp: groupes[Math.floor((i * groupes.length) / nombre)],
    });
  }
}

remplirSection(32, 1, "TC", 1, [3, 4], 100, premiersA);
remplirSection(30, 1, "TC", 2, [5, 6], 200);
remplirSection(24, 2, "TC", 7, [8, 9], 300);
remplirSection(28, 3, "IR", 10, [11], 400);

// Aïcha MBARGA a un compte étudiant (connexion par matricule).
etudiants[0].utilisateur = 20;
utilisateurs.push({
  ...personnel(20, "Aïcha Laure", "MBARGA ONANA", "ETUDIANT"),
  email: "aicha.mbarga@etudiant.supptic.cm",
  matricule: "25T014",
  telephone: "699112233",
});

// Inscriptions en cours de traitement (écran Inscriptions de la scolarité).
for (const [indice, statut] of [[35, "CONFIRMEE"], [36, "CONFIRMEE"], [37, "PROPOSEE"], [70, "CONFIRMEE"], [71, "PROPOSEE"]] as const) {
  etudiants[indice].inscription.statut = statut;
}
// Deux étudiants pas encore placés dans une classe.
for (const indice of [37, 71]) {
  etudiants[indice].classe = null;
  etudiants[indice].groupe_tp = null;
}
// ITT2 : un passage avec dette (RG-VAL-08).
etudiants[64].inscription.dettes = 2;
etudiants[64].decision_precedente = "ADMIS_AVEC_DETTE";

export function etudiantsDeSection(sectionId: number): EtudiantSim[] {
  const section = sections.find((s) => s.id === sectionId);
  if (!section) return [];
  return etudiants
    .filter((e) => (section.type === "CLASSE" ? e.classe === sectionId : e.groupe_tp === sectionId))
    .sort((a, b) => a.matricule.localeCompare(b.matricule));
}

// --- Affectations et notes -------------------------------------------------------

export type AffectationSim = { id: number; enseignant: number; ec: string; section: number; intervention: Intervention };

export const affectations: AffectationSim[] = [];
{
  let id = 1;
  const ajouter = (enseignant: number, ec: string, section: number, intervention: Intervention, idFixe?: number) =>
    affectations.push({ id: idFixe ?? id++, enseignant, ec, section, intervention });

  // M. Paul Ndongo (maquette Mes affectations).
  ajouter(3, "IT141", 1, "CLASSE", 12);
  ajouter(3, "IT141", 2, "CLASSE", 13);
  ajouter(3, "IT141", 4, "TP", 14);
  ajouter(3, "IT511", 10, "CLASSE", 15);
  id = 20;
  ajouter(4, "IT141", 3, "TP");
  ajouter(4, "IT141", 5, "TP");
  ajouter(4, "IT141", 6, "TP");
  // Titulaires des autres EC du semestre 1, classes A et B ; IT112 · B reste sans titulaire.
  const titulaires: Record<string, [number, number]> = {
    IT111: [5, 5], IT112: [5, 0], IT121: [8, 8], IT122: [9, 9], IT123: [9, 8], IT131: [10, 10],
    IT132: [6, 6], IT142: [11, 3], IT151: [8, 11], IT152: [10, 10], IT153: [11, 11],
  };
  for (const [ec, [a, b]] of Object.entries(titulaires)) {
    ajouter(a, ec, 1, "CLASSE");
    if (b) ajouter(b, ec, 2, "CLASSE");
  }
  ajouter(6, "IT132", 3, "TP");
  ajouter(6, "IT132", 4, "TP");
}

export function ligneId(etudiantId: number, ecCode: string): number {
  return etudiantId * 1000 + Number(ecCode.replace(/\D/g, ""));
}

export type FeuilleSim = {
  statut: StatutNote | null;
  soumise_le: string | null;
  valeurs: Record<number, { valeur: number | null; absent: boolean }>;
};

/** Feuilles de notes : clé « EC|section|type ». */
export const feuilles = new Map<string, FeuilleSim>();
export const cleFeuille = (ec: string, section: number, type: TypeNote) => `${ec}|${section}|${type}`;

export function feuille(ec: string, section: number, type: TypeNote): FeuilleSim {
  const cle = cleFeuille(ec, section, type);
  let f = feuilles.get(cle);
  if (!f) {
    f = { statut: null, soumise_le: null, valeurs: {} };
    feuilles.set(cle, f);
  }
  return f;
}

function remplirFeuille(ec: string, section: number, type: TypeNote, statut: StatutNote, soumise_le: string | null, manquants = 0, fixes: Record<string, number | "ABS" | null> = {}) {
  const f = feuille(ec, section, type);
  f.statut = statut;
  f.soumise_le = soumise_le;
  const alea = graine(section * 31 + ec.length + type.length * 7);
  const liste = etudiantsDeSection(section);
  liste.forEach((e, i) => {
    const fixe = fixes[e.matricule];
    if (fixe === "ABS") f.valeurs[ligneId(e.id, ec)] = { valeur: null, absent: true };
    else if (fixe !== undefined) {
      if (fixe !== null) f.valeurs[ligneId(e.id, ec)] = { valeur: fixe, absent: false };
    } else if (i < liste.length - manquants) {
      f.valeurs[ligneId(e.id, ec)] = { valeur: Math.round((6 + alea() * 12) * 4) / 4, absent: false };
    }
  });
}

remplirFeuille("IT141", 1, "CC", "SOUMISE", "2026-11-28T10:12:00+01:00", 0, {
  "25T014": 14.5, "25K027": 11, "25B031": 12.25, "25F008": 16, "25M042": 8.75, "25T019": 15.25,
});
remplirFeuille("IT141", 1, "SN", "BROUILLON", null, 3, {
  "25T014": 13.75, "25K027": 9.5, "25B031": null, "25F008": "ABS", "25M042": null, "25T019": 17,
});
remplirFeuille("IT141", 2, "CC", "SOUMISE", "2026-11-28T10:20:00+01:00");
remplirFeuille("IT141", 4, "TP", "SOUMISE", "2026-12-04T16:45:00+01:00");
remplirFeuille("IT511", 10, "CC", "SOUMISE", "2026-11-30T09:00:00+01:00");
remplirFeuille("IT511", 10, "SN", "SOUMISE", "2026-12-05T11:30:00+01:00");
remplirFeuille("IT111", 1, "CC", "SOUMISE", "2026-12-02T08:40:00+01:00");
remplirFeuille("IT131", 1, "SN", "SOUMISE", "2026-12-06T15:05:00+01:00");
remplirFeuille("IT121", 2, "CC", "PUBLIEE", "2026-11-25T14:00:00+01:00");
export const dernieresModifications = new Map<string, string>([[cleFeuille("IT141", 1, "SN"), "2026-12-07T14:32:00+01:00"]]);

// --- Résultats (écrits à la main : la simulation ne calcule pas, RG-VAL-10) --------------

/** Maquette Mes notes : Aïcha MBARGA, semestre 1. */
export const RESULTATS_AICHA: Resultats = {
  semestre: 1,
  moyenne: 11.86,
  credits: { acquis: 23, total: 30 },
  ues: [
    {
      code: "IT11", credits: 5, valide_a: 10, moyenne: 10.6, validee: true,
      ecs: [
        { code: "IT111", intitule: "Analyse 1", moyenne: 13.2, rattrapage: false, note_minimale: 10, compense: false },
        { code: "IT112", intitule: "Algèbre 1", moyenne: 8, rattrapage: false, note_minimale: 10, compense: true },
      ],
    },
    {
      code: "IT12", credits: 7, valide_a: 10, moyenne: 9.5, validee: false,
      ecs: [
        { code: "IT121", intitule: "Optique", moyenne: 12.5, rattrapage: false, note_minimale: 10, compense: false },
        { code: "IT122", intitule: "Électromagnétisme et électrostatique", moyenne: 8.5, rattrapage: true, note_minimale: 10, compense: false },
        { code: "IT123", intitule: "Électrocinétique et circuits électriques", moyenne: 7.5, rattrapage: true, note_minimale: 10, compense: false },
      ],
    },
    {
      code: "IT13", credits: 7, valide_a: 12, moyenne: 12.75, validee: true,
      ecs: [
        { code: "IT131", intitule: "Algorithmique et structures de données", moyenne: 12.5, rattrapage: false, note_minimale: 10, compense: false },
        { code: "IT132", intitule: "Programmation (langage C)", moyenne: 13, rattrapage: false, note_minimale: 10, compense: false },
      ],
    },
    {
      code: "IT14", credits: 7, valide_a: 12, moyenne: 13, validee: true,
      ecs: [
        { code: "IT141", intitule: "Concepts fondamentaux des réseaux informatiques", moyenne: 13.75, rattrapage: false, note_minimale: 10, compense: false },
        { code: "IT142", intitule: "Architecture des ordinateurs et systèmes d'exploitation", moyenne: 12.25, rattrapage: false, note_minimale: 10, compense: false },
      ],
    },
    {
      code: "IT15", credits: 4, valide_a: 10, moyenne: 14, validee: true,
      ecs: [
        { code: "IT151", intitule: "Anglais / Français général 1", moyenne: 14, rattrapage: false, note_minimale: 10, compense: false },
        { code: "IT152", intitule: "Sport", moyenne: 15, rattrapage: false, note_minimale: 10, compense: false },
        { code: "IT153", intitule: "Éducation civique", moyenne: 13, rattrapage: false, note_minimale: 10, compense: false },
      ],
    },
  ],
  rattrapage: { debut: "2027-01-12", fin: "2027-01-16", ecs: ["IT122", "IT123"] },
  decision: null,
};

/** Second jeu, toutes UE validées, pour les autres étudiants. */
export const RESULTATS_VALIDES: Resultats = {
  ...RESULTATS_AICHA,
  moyenne: 12.94,
  credits: { acquis: 30, total: 30 },
  ues: RESULTATS_AICHA.ues.map((ue) => ({
    ...ue,
    moyenne: ue.code === "IT12" ? 11.25 : ue.moyenne,
    validee: true,
    ecs: ue.ecs.map((ec) => ({ ...ec, moyenne: ec.rattrapage ? 11 : ec.moyenne, rattrapage: false, compense: false })),
  })),
  rattrapage: null,
};

export const resultatsPublies = { semestres: [1] as number[] };

// --- Admission -------------------------------------------------------------------

export const TYPES_PIECES = [
  { type: "PIECE_IDENTITE", libelle: "Pièce d'identité" },
  { type: "ACTE_NAISSANCE", libelle: "Acte de naissance" },
  { type: "DIPLOME", libelle: "Diplôme d'accès" },
  { type: "PHOTO", libelle: "Photo d'identité" },
];
export const libelleTypePiece = (type: string) => TYPES_PIECES.find((t) => t.type === type)?.libelle ?? type;

export type PieceSim = {
  id: number;
  type: string;
  nom_fichier: string;
  taille: number;
  avis: AvisPiece;
  motif: string;
  fichier?: Blob;
};

export type CandidatureSim = {
  id: number;
  utilisateur: number | null;
  nom: string;
  prenoms: string;
  date_naissance: string;
  telephone: string;
  email: string;
  statut: StatutCandidature;
  soumise_le: string | null;
  motif: string;
  pieces: PieceSim[];
  historique: EvenementHistorique[];
};

export const vague = {
  annee: "2027-2028",
  code: "ADM-7K4Q-29",
  debut: "2026-11-23T08:00:00+01:00",
  fin: "2026-12-31T23:59:00+01:00",
  active: true,
};

export const candidatures: CandidatureSim[] = [];
{
  let idPiece = 1;
  const dossiers: [string, string, StatutCandidature, string, number][] = [
    ["ABENA MEKONGO", "Christelle Danielle", "EN_EXAMEN", "2026-12-05T10:14:00+01:00", 4],
    ["OWONA NDI", "Kevin Junior", "SOUMIS", "2026-12-05T08:30:00+01:00", 4],
    ["NKOLO EBALE", "Sandrine Mireille", "SOUMIS", "2026-12-04T16:02:00+01:00", 3],
    ["MVONDO ZE", "Hervé Patrick", "SOUMIS", "2026-12-04T11:47:00+01:00", 4],
    ["BELLA ONGOLO", "Murielle Flore", "SOUMIS", "2026-12-03T09:20:00+01:00", 4],
    ["ETOGA ABOLO", "Samuel Didier", "SOUMIS", "2026-12-03T08:05:00+01:00", 4],
    ["ATEBA NGONO", "Rosine Estelle", "SOUMIS", "2026-12-02T17:40:00+01:00", 4],
    ["BIKOE ESSAMA", "Franck Olivier", "SOUMIS", "2026-12-02T15:11:00+01:00", 4],
    ["NGA MBALLA", "Diane Pauline", "SOUMIS", "2026-12-02T10:00:00+01:00", 4],
    ["EDJOA NKOA", "Lionel Marc", "SOUMIS", "2026-12-01T14:22:00+01:00", 4],
    ["ZOA AMOUGOU", "Grâce Vanessa", "SOUMIS", "2026-12-01T09:48:00+01:00", 4],
    ["MEKA OBAMA", "Thierry Jules", "SOUMIS", "2026-11-30T18:30:00+01:00", 4],
    ["ONDOUA BILOA", "Sonia Marlyse", "SOUMIS", "2026-11-30T12:15:00+01:00", 4],
    ["ESSIANE MINKO", "Paul Arnaud", "SOUMIS", "2026-11-29T16:55:00+01:00", 4],
    ["NDJANA MVONDO", "Estelle Carine", "COMPLEMENT_DEMANDE", "2026-11-27T10:00:00+01:00", 4],
    ["OYONO EKANI", "Boris Roland", "COMPLEMENT_DEMANDE", "2026-11-26T11:00:00+01:00", 4],
    ["AWOUMOU NANGA", "Inès Patricia", "COMPLEMENT_DEMANDE", "2026-11-26T09:30:00+01:00", 4],
    ["MBALLA ATEBA", "Hugues Valentin", "VALIDE", "2026-11-24T10:00:00+01:00", 4],
    ["NKODO ESSOMBA", "Mireille Laure", "VALIDE", "2026-11-24T11:00:00+01:00", 4],
    ["ABESSOLO ZANGA", "Fabrice Alain", "VALIDE", "2026-11-25T08:00:00+01:00", 4],
    ["EBOGO MEYE", "Chantal Prisca", "REJETE", "2026-11-25T09:00:00+01:00", 4],
    ["ESSOMBA OWONO", "Nadège Flore", "BROUILLON", "", 2],
  ];
  dossiers.forEach(([nom, prenoms, statut, soumise_le, nbPieces], i) => {
    const historique: EvenementHistorique[] = [];
    if (soumise_le) historique.push({ le: soumise_le, auteur: nomCourt({ nom, prenoms }), action: "Dossier soumis" });
    if (statut === "EN_EXAMEN") historique.push({ le: "2026-12-07T09:02:00+01:00", auteur: "Ruth BIYONG", action: "Examen commencé" });
    const avisFinal: AvisPiece = statut === "VALIDE" ? "CONFORME" : "A_VERIFIER";
    const pieces: PieceSim[] = TYPES_PIECES.slice(0, nbPieces).map((t) => ({
      id: idPiece++,
      type: t.type,
      nom_fichier: t.type === "PHOTO" ? `photo_${nom.split(" ")[0].toLowerCase()}.jpg` : `${t.type.toLowerCase()}.pdf`,
      taille: t.type === "PHOTO" ? 214 * 1024 : 480 * 1024 + i * 7000,
      avis: avisFinal,
      motif: "",
    }));
    let motif = "";
    if (statut === "EN_EXAMEN") {
      pieces[0].avis = "CONFORME";
      pieces[1].avis = "CONFORME";
      pieces[3].avis = "NON_CONFORME";
      pieces[3].motif = "Photo floue, à refaire sur fond clair";
    }
    if (statut === "COMPLEMENT_DEMANDE") {
      motif = "Le diplôme déposé est illisible. Déposez une copie numérisée nette.";
      pieces[2].avis = "NON_CONFORME";
      pieces[2].motif = "Copie illisible";
      historique.push({ le: "2026-12-01T10:00:00+01:00", auteur: "Ruth BIYONG", action: "Complément demandé" });
    }
    if (statut === "REJETE") {
      motif = "Le candidat ne figure pas sur la liste des admis au concours.";
      historique.push({ le: "2026-11-28T10:00:00+01:00", auteur: "Ruth BIYONG", action: "Dossier rejeté" });
    }
    if (statut === "VALIDE") historique.push({ le: "2026-11-27T10:00:00+01:00", auteur: "Ruth BIYONG", action: "Dossier validé" });
    candidatures.push({
      id: 100 + i,
      utilisateur: null,
      nom,
      prenoms,
      date_naissance: i === 0 ? "2007-03-12" : `200${6 + (i % 2)}-0${1 + (i % 9)}-${10 + (i % 18)}`,
      telephone: i === 0 ? "699123456" : `6${77000000 + i * 1234}`,
      email: i === 0 ? "christelle.abena@gmail.com" : `${prenoms.split(" ")[0]}.${nom.split(" ")[0]}@gmail.com`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""),
      statut,
      soumise_le: soumise_le || null,
      motif,
      pieces,
      historique,
    });
  });
}

// Compte candidat de démo : Nadège ESSOMBA OWONO, dossier en brouillon.
{
  const candidat = candidatures[candidatures.length - 1];
  utilisateurs.push({
    ...personnel(30, candidat.prenoms, candidat.nom, "CANDIDAT"),
    email: candidat.email,
    telephone: candidat.telephone,
  });
  candidat.utilisateur = 30;
}

export const compteurs = { matricule: 15, utilisateur: 100, candidature: 200, piece: 500, section: 50, periode: 10, annee: 10, ue: 500, ec: 500, affectation: 100 };
