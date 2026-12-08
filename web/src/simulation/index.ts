/**
 * Simulation de l'API (VITE_SIMULATION=1 et VITE_SIMULATION_HORS_LIGNE=1), pour travailler sans serveur.
 *
 * `simuler` reçoit chaque appel de lib/api.ts et renvoie une Response conforme à
 * docs/api.md (mêmes formes que le backend), ou null pour laisser passer l'appel vers l'API réelle.
 *
 * Depuis le lot 6, tout le contrat est livré : ROUTES (simulées même en ligne) est vide.
 * Hors ligne, ROUTES_LIVREES (lots 0 à 3) et ROUTES_LOTS_4_6 simulent tout, connexion comprise.
 * Comptes de démo dans donnees.ts, mot de passe « Demo-SIGIS-2026 » (celui de seed_demo) ;
 * l'étudiante se connecte avec le matricule 25T014.
 */
import { API_URL, lireJetons, type Options } from "@/lib/api";
import type { Role } from "@/lib/session";
import type {
  Affectation,
  ApercuCloture,
  Candidature,
  ComposanteAPublier,
  CorrectionNote,
  CandidatureResume,
  DossierEtudiant,
  EtudiantResume,
  FeuilleSaisie,
  Inscription,
  InscriptionResume,
  MaCandidature,
  MonAffectation,
  MonInscription,
  NoteACorriger,
  Resultats,
  Piece,
  RapportImport,
  TableauDeBord,
  TypeNote,
} from "@/lib/types";
import {
  ANNEE_ACTIVE,
  MOT_DE_PASSE_DEMO,
  RESULTATS_AICHA,
  RESULTATS_VALIDES,
  TYPES_PIECES,
  affectations,
  annees,
  candidatures,
  compteurs,
  dernieresModifications,
  cleFeuille,
  etudiants,
  etudiantsDeSection,
  feuille,
  feuilles,
  libelleRole,
  libelleSection,
  libelleTypePiece,
  ligneId,
  nomComplet,
  nomCourt,
  parametres,
  periodes,
  resultatsPublies,
  sections,
  specialites,
  trouverEc,
  ues,
  utilisateurs,
  vague,
  type CandidatureSim,
  type EtudiantSim,
  type PieceSim,
  type UtilisateurSim,
} from "./donnees";
import { pdfSimple, photoExemple } from "./fichiers";

const HORS_LIGNE = import.meta.env.VITE_SIMULATION_HORS_LIGNE === "1";
const DELAI_MS = 250;
const TAILLE_PAGE = 20;

// --- Réponses ----------------------------------------------------------------------

class ErreurSimulee extends Error {
  constructor(
    readonly statut: number,
    readonly code: string,
    detail: string,
    readonly erreurs: Record<string, string[]> = {},
  ) {
    super(detail);
  }
}

const json = (corps: unknown, statut = 200) =>
  new Response(JSON.stringify(corps), { status: statut, headers: { "Content-Type": "application/json" } });
const sansContenu = () => new Response(null, { status: 204 });
const fichier = (blob: Blob) => new Response(blob, { status: 200, headers: { "Content-Type": blob.type } });

const erreur400 = (detail: string, erreurs: Record<string, string[]> = {}, code = "donnees_invalides") =>
  new ErreurSimulee(400, code, detail, erreurs);
const erreur403 = () => new ErreurSimulee(403, "permission_refusee", "Vous n'avez pas accès à cette ressource.");
const erreur404 = (detail = "Ressource introuvable.") => new ErreurSimulee(404, "introuvable", detail);
const erreur409 = (detail: string, code = "etat_incompatible") => new ErreurSimulee(409, code, detail);

function paginer<T>(liste: T[], query: URLSearchParams) {
  const page = Math.max(1, Number(query.get("page") ?? 1));
  const debut = (page - 1) * TAILLE_PAGE;
  const suivant = debut + TAILLE_PAGE < liste.length;
  return {
    count: liste.length,
    next: suivant ? `?page=${page + 1}` : null,
    previous: page > 1 ? `?page=${page - 1}` : null,
    results: liste.slice(debut, debut + TAILLE_PAGE),
  };
}

const maintenant = () => new Date().toISOString();
const contient = (texte: string, q: string | null) =>
  !q || texte.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(q.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""));

// --- Utilisateur courant -------------------------------------------------------------

type Courant = { id: number; role: Role; nom: string; prenoms: string };
const cacheMoi = new Map<string, Courant>();

/** Utilisateur du jeton : simulé (comptes de démo) ou lu une fois sur l'API réelle. */
async function utilisateurCourant(): Promise<Courant> {
  const jetons = lireJetons();
  if (!jetons) throw new ErreurSimulee(401, "non_authentifie", "Informations d'authentification non fournies.");
  if (HORS_LIGNE) {
    const id = Number(jetons.access.replace("sim-acces-", ""));
    const u = utilisateurs.find((x) => x.id === id && x.actif);
    if (!u) throw new ErreurSimulee(401, "jeton_invalide", "Le jeton est invalide ou expiré.");
    return u;
  }
  const enCache = cacheMoi.get(jetons.access);
  if (enCache) return enCache;
  const reponse = await fetch(`${API_URL}/auth/moi/`, { headers: { Authorization: `Bearer ${jetons.access}`, Accept: "application/json" } });
  if (!reponse.ok) throw new ErreurSimulee(401, "jeton_invalide", "Le jeton est invalide ou expiré.");
  const moi = (await reponse.json()) as Courant;
  cacheMoi.set(jetons.access, moi);
  return moi;
}

async function exigerRole(...roles: Role[]): Promise<Courant> {
  const u = await utilisateurCourant();
  if (!roles.includes(u.role)) throw erreur403();
  return u;
}

// --- Sérialisation -------------------------------------------------------------------

function serialiserCompte(u: UtilisateurSim) {
  return {
    id: u.id,
    nom: u.nom,
    prenoms: u.prenoms,
    nom_complet: nomComplet(u),
    email: u.email,
    telephone: u.telephone,
    role: u.role,
    role_libelle: libelleRole(u.role),
    actif: u.actif,
    mdp_provisoire: u.mdp_provisoire,
    date_creation: u.date_creation,
  };
}

function serialiserMoi(u: UtilisateurSim) {
  return {
    id: u.id,
    email: u.email,
    nom: u.nom,
    prenoms: u.prenoms,
    nom_complet: nomComplet(u),
    nom_court: nomCourt(u),
    telephone: u.telephone,
    role: u.role,
    role_libelle: libelleRole(u.role),
    mdp_provisoire: u.mdp_provisoire,
    ...(u.matricule ? { matricule: u.matricule } : {}),
  };
}

const personne = (id: number) => {
  const u = utilisateurs.find((x) => x.id === id);
  return { id, nom_complet: u ? nomComplet(u) : `Compte n° ${id}` };
};

function serialiserAffectation(a: (typeof affectations)[number]): Affectation {
  const trouve = trouverEc(a.ec)!;
  const section = sections.find((s) => s.id === a.section)!;
  return {
    id: a.id,
    enseignant: personne(a.enseignant),
    ec: { id: trouve.ec.id, code: trouve.ec.code, intitule: trouve.ec.intitule, composantes: trouve.ec.composantes },
    ue: trouve.ue.code,
    section: { id: section.id, libelle: section.libelle, niveau: section.niveau, type: section.type },
    intervention: a.intervention,
    annee: "2026-2027",
  };
}

/** Composantes saisies par une affectation (RG-NOT-03) : CC et SN pour la classe, TP pour le groupe. */
function typesAffectation(a: (typeof affectations)[number]): TypeNote[] {
  const { ec } = trouverEc(a.ec)!;
  const types = ec.composantes.map((c) => c.type as TypeNote);
  if (a.intervention === "TP") return types.filter((t) => t === "TP");
  return types.filter((t) => t !== "TP");
}

function compterSaisies(ec: string, section: number, type: TypeNote) {
  const f = feuilles.get(cleFeuille(ec, section, type));
  if (!f) return 0;
  return etudiantsDeSection(section).filter((e) => {
    const v = f.valeurs[ligneId(e.id, ec)];
    return v && (v.absent || v.valeur !== null);
  }).length;
}

function serialiserMonAffectation(a: (typeof affectations)[number]): MonAffectation {
  const { ue, ec } = trouverEc(a.ec)!;
  const section = sections.find((s) => s.id === a.section)!;
  const composantes: MonAffectation["composantes"] = {};
  for (const type of typesAffectation(a)) {
    const f = feuilles.get(cleFeuille(a.ec, a.section, type));
    composantes[type] = { statut: f?.statut ?? null, saisies: compterSaisies(a.ec, a.section, type) };
  }
  // RG-NOT-07, RG-VAL-06 : le titulaire saisit le rattrapage des seuls éligibles (exemple : deux étudiants de la classe).
  if (a.intervention === "CLASSE") {
    const f = feuilles.get(cleFeuille(a.ec, a.section, "RATTRAPAGE"));
    const eligibles = etudiantsDeSection(a.section).slice(0, 2);
    const saisies = eligibles.filter((e) => {
      const v = f?.valeurs[ligneId(e.id, a.ec)];
      return v && (v.absent || v.valeur !== null);
    }).length;
    composantes.RATTRAPAGE = { statut: f?.statut ?? null, saisies, effectif: eligibles.length };
  }
  return {
    id: a.id,
    ec: { id: ec.id, code: ec.code, intitule: ec.intitule },
    ue: ue.code,
    semestre: ue.semestre,
    section: libelleSection(section),
    section_id: section.id,
    intervention: a.intervention,
    effectif: etudiantsDeSection(a.section).length,
    composantes,
    derniere_modification:
      typesAffectation(a)
        .map((t) => dernieresModifications.get(cleFeuille(a.ec, a.section, t)))
        .filter((d): d is string => Boolean(d))
        .sort()
        .pop() ?? null,
  };
}

function serialiserPiece(p: PieceSim): Piece {
  return { id: p.id, type: p.type, nom_original: p.nom_fichier, taille: p.taille, avis: p.avis, motif: p.motif, deposee_le: "2026-12-01T10:00:00+01:00" };
}

const STATUT_PAR_ACTION: Record<string, Candidature["statut"]> = {
  "Compte créé": "BROUILLON",
  "Dossier soumis": "SOUMIS",
  "Examen commencé": "EN_EXAMEN",
  "Complément demandé": "COMPLEMENT_DEMANDE",
  "Dossier validé": "VALIDE",
  "Dossier rejeté": "REJETE",
};

function resumeCandidature(c: CandidatureSim): CandidatureResume {
  return {
    id: c.id,
    nom_complet: nomComplet(c),
    date_naissance: c.date_naissance,
    statut: c.statut,
    soumise_le: c.soumise_le,
    nb_pieces: c.pieces.length,
    nb_conformes: c.pieces.filter((p) => p.avis === "CONFORME").length,
    nb_attendues: TYPES_PIECES.length,
  };
}

function maCandidature(c: CandidatureSim): MaCandidature {
  return {
    id: c.id,
    nom: c.nom,
    prenoms: c.prenoms,
    nom_complet: nomComplet(c),
    email: c.email,
    telephone: c.telephone,
    date_naissance: c.date_naissance,
    annee: vague.annee,
    statut: c.statut,
    motif: c.motif,
    soumise_le: c.soumise_le,
    matricule: etudiants.find((e) => e.nom === c.nom && e.prenoms === c.prenoms)?.matricule ?? null,
    pieces_attendues: TYPES_PIECES.map((t) => t.type),
    pieces: c.pieces.map(serialiserPiece),
  };
}

function detailCandidature(c: CandidatureSim): Candidature {
  return {
    ...maCandidature(c),
    historique: c.historique.map((h) => ({ le: h.le, statut: STATUT_PAR_ACTION[h.action] ?? c.statut, par: h.auteur })),
  };
}

function codeVague() {
  const ouverte = vague.active && new Date(vague.debut) <= new Date() && new Date() <= new Date(vague.fin);
  return { id: 1, annee: 3, annee_libelle: vague.annee, code: vague.code, debut: vague.debut, fin: vague.fin, active: vague.active, ouverte };
}

const nomSection = (id: number | null) => {
  const s = sections.find((x) => x.id === id);
  return s ? s.nom : null;
};

function inscriptionResume(e: EtudiantSim): InscriptionResume {
  return {
    id: e.inscription.id,
    annee: "2026-2027",
    niveau: e.niveau,
    specialite: e.specialite,
    classe: nomSection(e.classe),
    groupe_tp: nomSection(e.groupe_tp),
    statut: e.inscription.statut,
    decision: null,
    nb_ecs: monInscription(e).ues.reduce((n, u) => n + u.ecs.length, 0),
    nb_ecs_en_dette: e.inscription.dettes,
  };
}

function resumeEtudiant(e: EtudiantSim): EtudiantResume {
  return { id: e.id, matricule: e.matricule, nom: e.nom, prenoms: e.prenoms, nom_complet: nomComplet(e), email: e.email, inscription: inscriptionResume(e) };
}

function baseInscription(e: EtudiantSim) {
  const classe = sections.find((x) => x.id === e.classe);
  const groupe = sections.find((x) => x.id === e.groupe_tp);
  const statut = e.inscription.statut;
  return {
    id: e.inscription.id,
    statut,
    statut_libelle: { PROPOSEE: "Proposée", CONFIRMEE: "Confirmée", VALIDEE: "Validée" }[statut],
    annee: "2026-2027",
    annee_id: ANNEE_ACTIVE,
    niveau: e.niveau,
    specialite: e.specialite,
    classe: classe?.nom ?? null,
    classe_id: classe?.id ?? null,
    groupe_tp: groupe?.nom ?? null,
    groupe_tp_id: groupe?.id ?? null,
    decision: null,
  };
}

function serialiserInscription(e: EtudiantSim): Inscription {
  return { ...baseInscription(e), matricule: e.matricule, nom_complet: nomComplet(e) };
}

function resultatsDe(e: EtudiantSim) {
  return e.matricule === "25T014" ? RESULTATS_AICHA : RESULTATS_VALIDES;
}

/** Notes publiées d'un étudiant : composantes cohérentes avec les moyennes du jeu de résultats. */
const notesPubliees = new Map<number, NoteACorriger[]>();
function notesDe(e: EtudiantSim): NoteACorriger[] {
  let notes = notesPubliees.get(e.id);
  if (notes) return notes;
  notes = [];
  if (e.niveau === 1) {
    for (const ue of resultatsDe(e).ues) {
      for (const ecRes of ue.ecs) {
        const trouve = trouverEc(ecRes.code);
        if (!trouve || ecRes.moyenne === null) continue;
        const m = ecRes.moyenne;
        for (const c of trouve.ec.composantes) {
          // CC et TP un peu au-dessus, SN un peu en dessous : la somme pondérée reste la moyenne affichée.
          const valeur = c.type === "NOTE" ? m : c.type === "SN" ? m - 1 : m + 1.5;
          notes.push({
            id: ligneId(e.id, ecRes.code) * 10 + ["CC", "TP", "SN", "NOTE"].indexOf(c.type),
            ec: ecRes.code,
            intitule: ecRes.intitule,
            type: c.type as TypeNote,
            valeur: Math.min(20, Math.max(0, valeur)),
            absent: false,
          });
        }
      }
    }
  }
  notesPubliees.set(e.id, notes);
  return notes;
}
const historiqueNotes = new Map<number, CorrectionNote[]>();

/** Résultats du dossier étudiant : les deux semestres du niveau, notes publiées avec leurs identifiants. */
function resultatsDossier(e: EtudiantSim): Resultats[] {
  const [s1, s2] = [e.niveau * 2 - 1, e.niveau * 2];
  const vide = (semestre: number): Resultats => ({ semestre, annee: "2026-2027", moyenne: null, credits: { acquis: 0, total: 30 }, ues: [], rattrapage: null, decision: null });
  if (e.niveau !== 1) return [vide(s1), vide(s2)];
  const notes = notesDe(e);
  const r = resultatsDe(e) as Resultats;
  return [
    {
      ...r,
      annee: "2026-2027",
      ues: r.ues.map((ue) => ({
        ...ue,
        complete: true,
        ecs: ue.ecs.map((ec) => ({ ...ec, notes: Object.fromEntries(notes.filter((n) => n.ec === ec.code).map((n) => [n.type, { id: n.id, valeur: n.valeur, absent: n.absent }])) })),
      })),
    },
    vide(s2),
  ];
}

function dossierEtudiant(e: EtudiantSim): DossierEtudiant {
  const candidature = candidatures.find((c) => c.nom === e.nom && c.prenoms === e.prenoms);
  const inscriptions: InscriptionResume[] = [inscriptionResume(e)];
  if (e.niveau > 1) {
    inscriptions.push({ id: e.inscription.id - 500, annee: "2025-2026", niveau: e.niveau - 1, specialite: "TC", classe: "A", groupe_tp: "G1", statut: "VALIDEE", decision: e.decision_precedente ?? "ADMIS" });
  }
  const historique: DossierEtudiant["historique"] = [{ le: "2026-09-14T09:00:00+01:00", inscription: e.inscription.id, action: "création", statut: "PROPOSEE", niveau: e.niveau, par: null }];
  if (e.inscription.statut !== "PROPOSEE") historique.unshift({ le: "2026-09-20T10:30:00+01:00", inscription: e.inscription.id, action: "modification", statut: "CONFIRMEE", niveau: e.niveau, par: nomComplet(e) });
  if (e.inscription.statut === "VALIDEE") historique.unshift({ le: "2026-09-25T11:00:00+01:00", inscription: e.inscription.id, action: "modification", statut: "VALIDEE", niveau: e.niveau, par: "BIYONG Ruth" });
  return {
    ...resumeEtudiant(e),
    telephone: e.telephone,
    date_naissance: e.date_naissance,
    actif: true,
    pieces: candidature ? candidature.pieces.map((p) => ({ id: p.id, type: p.type, avis: p.avis, motif: p.motif })) : [],
    inscriptions,
    historique,
    resultats: resultatsDossier(e),
  };
}

function monInscription(e: EtudiantSim): MonInscription {
  const semestres = [e.niveau * 2 - 1, e.niveau * 2];
  const programme = ues.filter((u) => semestres.includes(u.semestre) && (u.semestre <= 3 ? u.specialite === "TC" : u.specialite === e.specialite));
  return {
    ...baseInscription(e),
    ues: programme.map((u) => ({
      code: u.code,
      semestre: u.semestre,
      specialite: u.specialite,
      categorie: u.categorie,
      credits: u.credits,
      valide_a: u.valide_a,
      en_dette: false,
      ecs: u.ecs.map((ec) => ({ ligne: ligneId(e.id, ec.code), id: ec.id, code: ec.code, intitule: ec.intitule, en_dette: false })),
    })),
  };
}

async function etudiantCourant(): Promise<EtudiantSim> {
  const u = await exigerRole("ETUDIANT");
  const e = etudiants.find((x) => x.utilisateur === u.id);
  if (!e) throw erreur404("Aucune fiche étudiant pour ce compte.");
  return e;
}

async function candidatureCourante(): Promise<CandidatureSim> {
  const u = await exigerRole("CANDIDAT");
  const c = candidatures.find((x) => x.utilisateur === u.id);
  if (!c) throw erreur404("Aucun dossier pour ce compte.");
  return c;
}

const DOSSIER_MODIFIABLE = ["BROUILLON", "COMPLEMENT_DEMANDE"];
function exigerDossierModifiable(c: CandidatureSim) {
  // RG-ADM-02 : après soumission, plus de modification, sauf complément demandé.
  if (!DOSSIER_MODIFIABLE.includes(c.statut)) throw erreur409("Votre dossier est verrouillé : il a déjà été soumis.", "dossier_verrouille");
}

// --- Tableau de bord ---------------------------------------------------------------

async function tableauDeBord(): Promise<TableauDeBord> {
  const u = await utilisateurCourant();
  const saisie = periodes.find((p) => p.type === "SAISIE" && p.semestre === 1)!;
  const rattrapage = periodes.find((p) => p.type === "RATTRAPAGE" && p.semestre === 1)!;
  const calendrier = [
    { libelle: "Saisie des notes de CC, TP et SN · semestre 1", debut: null, fin: saisie.fin },
    { libelle: "Session de rattrapage, puis saisie des notes de rattrapage", debut: rattrapage.debut, fin: rattrapage.fin },
    { libelle: "Début du semestre 2", debut: "2027-02-08", fin: null },
  ];
  switch (u.role) {
    case "ADMIN":
      return {
        indicateurs: [
          { libelle: "Année en cours", valeur: "2026-2027 · S1" },
          { libelle: "Enseignants actifs", valeur: utilisateurs.filter((x) => x.role === "ENSEIGNANT" && x.actif).length },
          { libelle: "Étudiants inscrits", valeur: etudiants.length },
          { libelle: "Comptes du personnel", valeur: utilisateurs.filter((x) => !["ETUDIANT", "CANDIDAT"].includes(x.role)).length },
        ],
        taches: [
          { titre: "1 EC sans titulaire", detail: "Algèbre 1 (IT112) · ITT1 · B", statut: { libelle: "Bloquant", ton: "danger" }, lien: { libelle: "Affectations", chemin: "/affectations" } },
          { titre: "Semestre 2 incomplet", detail: "S4 · RC : 26 crédits sur 30 définis", statut: { libelle: "À compléter", ton: "attente" }, lien: { libelle: "Structure", chemin: "/structure" } },
          { titre: "1 compte jamais utilisé", detail: "Mot de passe provisoire non changé", statut: { libelle: "À vérifier", ton: "neutre" }, lien: { libelle: "Comptes", chemin: "/comptes" } },
        ],
        calendrier,
      };
    case "SCOLARITE": {
      const aExaminer = candidatures.filter((c) => c.statut === "SOUMIS" || c.statut === "EN_EXAMEN").length;
      const aPublier = [...feuilles.values()].filter((f) => f.statut === "SOUMISE").length;
      const aValider = etudiants.filter((e) => e.inscription.statut === "CONFIRMEE").length;
      return {
        indicateurs: [
          { libelle: "Dossiers à examiner", valeur: aExaminer },
          { libelle: "Notes à publier", valeur: aPublier },
          { libelle: "Inscriptions à valider", valeur: aValider },
          { libelle: "Étudiants inscrits", valeur: etudiants.length },
        ],
        taches: [
          { titre: `${aExaminer} dossiers d'admission à examiner`, detail: "Vague 2027-2028", statut: { libelle: "En attente", ton: "attente" }, lien: { libelle: "Dossiers", chemin: "/dossiers" } },
          { titre: `${aPublier} composantes soumises`, detail: "En attente de publication", statut: { libelle: "À publier", ton: "attente" }, lien: { libelle: "Notes", chemin: "/notes" } },
          { titre: `${aValider} inscriptions confirmées`, detail: "À valider par la scolarité", statut: { libelle: "À valider", ton: "neutre" }, lien: { libelle: "Inscriptions", chemin: "/inscriptions" } },
        ],
        calendrier,
      };
    }
    case "ENSEIGNANT": {
      const miennes = affectations.filter((a) => a.enseignant === u.id).map(serialiserMonAffectation);
      const taches: TableauDeBord["taches"] = [];
      for (const a of miennes) {
        for (const [type, etat] of Object.entries(a.composantes)) {
          if (etat.statut === "BROUILLON")
            taches.push({ titre: `${type} à terminer`, detail: `EC ${a.ec.code} · ${a.section} · ${etat.saisies} / ${a.effectif} saisies`, statut: { libelle: "Brouillon", ton: "attente" }, lien: { libelle: "Continuer", chemin: `/mes-affectations/${a.id}?type=${type}` } });
          else if (etat.statut === null)
            taches.push({ titre: `${type} à saisir`, detail: `EC ${a.ec.code} · ${a.section} · ${etat.saisies} / ${a.effectif} saisies`, statut: { libelle: "À faire", ton: "neutre" }, lien: { libelle: "Saisir", chemin: `/mes-affectations/${a.id}?type=${type}` } });
        }
      }
      return {
        indicateurs: [
          { libelle: "Affectations ce semestre", valeur: miennes.filter((a) => a.semestre === 1).length },
          { libelle: "Saisies à terminer", valeur: taches.length },
          { libelle: "Étudiants suivis", valeur: miennes.filter((a) => a.intervention === "CLASSE").reduce((n, a) => n + a.effectif, 0) },
          { libelle: "Fin de la saisie", valeur: "18 déc. 2026" },
        ],
        taches,
        calendrier,
      };
    }
    case "ETUDIANT":
      return {
        indicateurs: [
          { libelle: "Moyenne du semestre 1", valeur: "11,86 / 20" },
          { libelle: "Crédits acquis", valeur: "23 / 30" },
          { libelle: "EC à rattraper", valeur: 2 },
          { libelle: "Inscription 2026-2027", valeur: "Validée" },
        ],
        taches: [
          { titre: "Rattrapage du 12 au 16 janv. 2027", detail: "2 EC de l'UE IT12 à repasser", statut: { libelle: "Rattrapage", ton: "attente" }, lien: { libelle: "Mes notes", chemin: "/mes-notes" } },
        ],
        calendrier: calendrier.slice(1),
      };
    case "CANDIDAT": {
      const c = candidatures.find((x) => x.utilisateur === u.id) ?? candidatures[candidatures.length - 1];
      const manquantes = TYPES_PIECES.length - c.pieces.length;
      return {
        indicateurs: [
          { libelle: "État du dossier", valeur: c.statut === "BROUILLON" ? "Brouillon" : c.statut === "SOUMIS" ? "Soumis" : "En cours" },
          { libelle: "Pièces déposées", valeur: `${c.pieces.length} / ${TYPES_PIECES.length}` },
          { libelle: "Fin de l'admission", valeur: "31 déc. 2026" },
        ],
        taches: DOSSIER_MODIFIABLE.includes(c.statut)
          ? [{ titre: manquantes > 0 ? `${manquantes} pièces à déposer` : "Dossier prêt à soumettre", detail: "Complétez puis soumettez votre dossier", statut: { libelle: "À faire", ton: "attente" }, lien: { libelle: "Mon dossier", chemin: "/mon-dossier" } }]
          : [],
        calendrier: [{ libelle: "Dépôt des dossiers d'admission", debut: vague.debut, fin: vague.fin }],
      };
    }
  }
}

// --- Routes ------------------------------------------------------------------------------

type Contexte = { params: string[]; query: URLSearchParams; corps: unknown };
type Gestionnaire = (c: Contexte) => Promise<Response> | Response;
type Route = [Options["methode"], RegExp, Gestionnaire];

const corpsObjet = (corps: unknown) => (corps && typeof corps === "object" && !(corps instanceof FormData) ? (corps as Record<string, unknown>) : {});
const champObligatoire = (valeur: unknown) => typeof valeur === "string" && valeur.trim() !== "";
const OBLIGATOIRE = ["Ce champ est obligatoire."];

/** Lots déjà livrés (0 à 3) : simulés seulement hors ligne (VITE_SIMULATION_HORS_LIGNE=1). */
/** Feuille de saisie au format du backend (notes/views.py, feuille()). */
function feuilleSaisie(a: (typeof affectations)[number], type: TypeNote): FeuilleSaisie {
  const { ue, ec } = trouverEc(a.ec)!;
  const section = sections.find((x) => x.id === a.section)!;
  const periode = periodes.find((p) => p.type === (type === "RATTRAPAGE" ? "RATTRAPAGE" : "SAISIE") && p.semestre === 1);
  let liste = etudiantsDeSection(a.section);
  // RG-VAL-06 : au rattrapage, seuls les étudiants éligibles (exemple : deux étudiants).
  if (type === "RATTRAPAGE") liste = liste.slice(0, 2);
  const f = feuille(a.ec, a.section, type);
  const lignes = liste.map((e) => {
    const v = f.valeurs[ligneId(e.id, a.ec)];
    const saisie = v && (v.absent || v.valeur !== null);
    return { ligne: ligneId(e.id, a.ec), matricule: e.matricule, nom: nomComplet(e), valeur: v?.valeur ?? null, absent: v?.absent ?? false, statut: saisie ? f.statut : null };
  });
  return {
    affectation: a.id,
    type,
    ec: { id: ec.id, code: ec.code, intitule: ec.intitule, ue: ue.code },
    section: libelleSection(section),
    periode: { ouverte: periode?.ouverte ?? false, debut: periode?.debut ?? null, fin: periode?.fin ?? null },
    ponderation: Object.fromEntries(ec.composantes.map((c) => [c.type, c.poids])),
    note_minimale: ec.note_minimale ?? null,
    statut: f.statut,
    effectif: lignes.length,
    saisies: lignes.filter((l) => l.absent || l.valeur !== null).length,
    lignes,
  };
}

const ROUTES_LIVREES: Route[] = [
  ["POST", /^\/auth\/token\/$/, ({ corps }) => {
    const { identifiant, mot_de_passe } = corpsObjet(corps) as { identifiant?: string; mot_de_passe?: string };
    const u = utilisateurs.find((x) => x.actif && (x.email === identifiant?.trim().toLowerCase() || x.matricule === identifiant?.trim().toUpperCase()));
    if (!u || u.mot_de_passe !== mot_de_passe) throw new ErreurSimulee(401, "identifiants_invalides", "Identifiant ou mot de passe incorrect.");
    return json({ access: `sim-acces-${u.id}`, refresh: `sim-rafraichissement-${u.id}`, utilisateur: { id: u.id, role: u.role, nom_court: nomCourt(u), mdp_provisoire: u.mdp_provisoire } });
  }],
  ["GET", /^\/auth\/moi\/$/, async () => {
    const c = await utilisateurCourant();
    return json(serialiserMoi(utilisateurs.find((x) => x.id === c.id)!));
  }],
  ["POST", /^\/auth\/mot-de-passe\/$/, async ({ corps }) => {
    const c = await utilisateurCourant();
    const u = utilisateurs.find((x) => x.id === c.id)!;
    const { actuel, nouveau } = corpsObjet(corps) as { actuel?: string; nouveau?: string };
    if (actuel !== u.mot_de_passe) throw erreur400("Données invalides.", { actuel: ["Le mot de passe actuel est incorrect."] });
    if (!nouveau || nouveau.length < 8) throw erreur400("Données invalides.", { nouveau: ["Le mot de passe doit contenir au moins 8 caractères."] });
    u.mot_de_passe = nouveau;
    u.mdp_provisoire = false;
    return sansContenu();
  }],
  ["GET", /^\/sante\/$/, () => json({ statut: "ok" })],
  ["GET", /^\/comptes\/$/, async ({ query }) => {
    await exigerRole("ADMIN");
    const role = query.get("role");
    const q = query.get("q");
    const liste = utilisateurs
      .filter((u) => ["ENSEIGNANT", "SCOLARITE", "ADMIN"].includes(u.role) && (!role || u.role === role) && (contient(nomComplet(u), q) || contient(u.email, q)))
      .map(serialiserCompte);
    return json(paginer(liste, query));
  }],
  ["POST", /^\/comptes\/$/, async ({ corps }) => {
    await exigerRole("ADMIN");
    const { nom, prenoms, email, role } = corpsObjet(corps) as Record<string, string>;
    const erreurs: Record<string, string[]> = {};
    if (!champObligatoire(nom)) erreurs.nom = OBLIGATOIRE;
    if (!champObligatoire(prenoms)) erreurs.prenoms = OBLIGATOIRE;
    if (!champObligatoire(email)) erreurs.email = OBLIGATOIRE;
    else if (utilisateurs.some((u) => u.email === email.toLowerCase())) erreurs.email = ["Un compte utilise déjà cet e-mail."];
    if (Object.keys(erreurs).length) throw erreur400("Données invalides.", erreurs);
    const motDePasse = `K${Math.random().toString(36).slice(2, 5)}-${Math.random().toString(36).slice(2, 6)}`;
    const u: UtilisateurSim = { id: compteurs.utilisateur++, email: email.toLowerCase(), nom: nom.toUpperCase(), prenoms, telephone: "", role: role as Role, actif: true, mdp_provisoire: true, mot_de_passe: motDePasse, date_creation: maintenant() };
    utilisateurs.push(u);
    return json({ ...serialiserCompte(u), mot_de_passe_provisoire: motDePasse }, 201);
  }],
  ["PATCH", /^\/comptes\/(\d+)\/$/, async ({ params, corps }) => {
    await exigerRole("ADMIN");
    const u = utilisateurs.find((x) => x.id === Number(params[0]));
    if (!u) throw erreur404();
    Object.assign(u, corpsObjet(corps));
    return json(serialiserCompte(u));
  }],
  ["POST", /^\/comptes\/(\d+)\/reinitialiser-mot-de-passe\/$/, async ({ params }) => {
    await exigerRole("ADMIN");
    const u = utilisateurs.find((x) => x.id === Number(params[0]));
    if (!u) throw erreur404();
    u.mot_de_passe = `R${Math.random().toString(36).slice(2, 5)}-${Math.random().toString(36).slice(2, 6)}`;
    u.mdp_provisoire = true;
    return json({ mot_de_passe_provisoire: u.mot_de_passe });
  }],

  // --- Lot 2 (structure), mêmes formes que le backend : listes paginées ---
  ["GET", /^\/annees\/$/, async ({ query }) => {
    await utilisateurCourant();
    return json(paginer(annees.map((a) => ({ ...a, statut_libelle: { PREPARATION: "En préparation", ACTIVE: "Active", CLOTUREE: "Clôturée" }[a.statut] })), query));
  }],
  ["POST", /^\/annees\/$/, async ({ corps }) => {
    await exigerRole("ADMIN");
    const d = corpsObjet(corps) as Record<string, string>;
    const erreurs: Record<string, string[]> = {};
    if (!champObligatoire(d.libelle)) erreurs.libelle = OBLIGATOIRE;
    else if (annees.some((a) => a.libelle === d.libelle)) erreurs.libelle = ["année académique avec ce libellé existe déjà."];
    if (!d.date_debut) erreurs.date_debut = OBLIGATOIRE;
    if (!d.date_fin) erreurs.date_fin = OBLIGATOIRE;
    if (Object.keys(erreurs).length) throw erreur400("Données invalides.", erreurs);
    if (d.date_fin <= d.date_debut) throw erreur400("Données invalides.", { date_fin: ["La date de fin doit suivre la date de début."] });
    const annee = { id: compteurs.annee++, libelle: d.libelle, date_debut: d.date_debut, date_fin: d.date_fin, statut: "PREPARATION" as const };
    annees.unshift(annee);
    return json({ ...annee, statut_libelle: "En préparation" }, 201);
  }],
  ["POST", /^\/annees\/(\d+)\/activer\/$/, async ({ params }) => {
    await exigerRole("ADMIN");
    const annee = annees.find((a) => a.id === Number(params[0]));
    if (!annee) throw erreur404();
    if (annee.statut !== "PREPARATION") throw erreur409("Seule une année en préparation peut être activée.", "annee_non_en_preparation");
    if (annees.some((a) => a.statut === "ACTIVE")) throw erreur409("Une autre année est déjà active.", "autre_annee_active");
    annee.statut = "ACTIVE";
    return json({ ...annee, statut_libelle: "Active" });
  }],
  ["GET", /^\/specialites\/$/, async ({ query }) => {
    await utilisateurCourant();
    return json(paginer(specialites, query));
  }],
  ["GET", /^\/ues\/$/, async ({ query }) => {
    await utilisateurCourant();
    const semestre = query.get("semestre");
    const specialite = query.get("specialite");
    return json(paginer(ues.filter((u) => (!semestre || u.semestre === Number(semestre)) && (!specialite || u.specialite === specialite)), query));
  }],
  ["POST", /^\/ues\/$/, async ({ corps }) => {
    await exigerRole("ADMIN");
    const d = corpsObjet(corps) as Record<string, string | number>;
    const erreurs: Record<string, string[]> = {};
    if (!champObligatoire(d.code)) erreurs.code = OBLIGATOIRE;
    else if (ues.some((u) => u.code === d.code && u.specialite === d.specialite)) erreurs.code = ["Une UE porte déjà ce code dans cette spécialité."];
    if (!(Number(d.credits) >= 1)) erreurs.credits = ["Assurez-vous que cette valeur est supérieure ou égale à 1."];
    if (!(Number(d.valide_a) >= 0 && Number(d.valide_a) <= 20)) erreurs.valide_a = ["Assurez-vous que cette valeur est comprise entre 0 et 20."];
    if ((Number(d.semestre) <= 3) !== (d.specialite === "TC")) erreurs.specialite = ["Tronc commun (TC) aux semestres 1 à 3, spécialité IR, RC ou RT à partir du semestre 4."];
    if (Object.keys(erreurs).length) throw erreur400("Données invalides.", erreurs);
    const ue = { id: compteurs.ue++, code: String(d.code), semestre: Number(d.semestre), niveau: Math.ceil(Number(d.semestre) / 2), specialite: d.specialite as "TC", categorie: d.categorie as "FONDAMENTALE", credits: Number(d.credits), valide_a: Number(d.valide_a), ecs: [] };
    ues.push(ue);
    return json(ue, 201);
  }],
  ["PATCH", /^\/ues\/(\d+)\/$/, async ({ params, corps }) => {
    await exigerRole("ADMIN");
    const ue = ues.find((u) => u.id === Number(params[0]));
    if (!ue) throw erreur404();
    const d = corpsObjet(corps) as Record<string, string | number>;
    if ("credits" in d && !(Number(d.credits) >= 1)) throw erreur400("Données invalides.", { credits: ["Assurez-vous que cette valeur est supérieure ou égale à 1."] });
    if ("valide_a" in d && !(Number(d.valide_a) >= 0 && Number(d.valide_a) <= 20)) throw erreur400("Données invalides.", { valide_a: ["Assurez-vous que cette valeur est comprise entre 0 et 20."] });
    if ("categorie" in d) ue.categorie = d.categorie as "FONDAMENTALE";
    if ("credits" in d) ue.credits = Number(d.credits);
    if ("valide_a" in d) ue.valide_a = Number(d.valide_a);
    return json(ue);
  }],
  ["POST", /^\/ecs\/$/, async ({ corps }) => {
    await exigerRole("ADMIN");
    const d = corpsObjet(corps) as { ue?: number; code?: string; intitule?: string; note_minimale?: number; composantes?: { type: string; poids: number }[] };
    const ue = ues.find((u) => u.id === Number(d.ue));
    if (!ue) throw erreur400("Données invalides.", { ue: ["UE introuvable."] });
    const erreurs: Record<string, string[]> = {};
    if (!champObligatoire(d.code)) erreurs.code = OBLIGATOIRE;
    else if (ue.ecs.some((e) => e.code === d.code)) erreurs.code = ["Un EC porte déjà ce code dans cette UE."];
    if (!champObligatoire(d.intitule)) erreurs.intitule = OBLIGATOIRE;
    // RG-NOT-02 : total des poids = 100.
    const total = (d.composantes ?? []).reduce((n, c) => n + Number(c.poids), 0);
    if (total !== 100) erreurs.composantes = ["Le total des poids doit être égal à 100."];
    if (Object.keys(erreurs).length) throw erreur400("Données invalides.", erreurs);
    const ec = { id: compteurs.ec++, code: d.code!, intitule: d.intitule!, note_minimale: d.note_minimale ?? Number(parametres.note_minimale_ec), composantes: (d.composantes ?? []).map((c) => ({ type: c.type as "CC", poids: Number(c.poids) })) };
    ue.ecs.push(ec);
    return json({ ...ec, ue: ue.id }, 201);
  }],
  ["PATCH", /^\/ecs\/(\d+)\/$/, async ({ params, corps }) => {
    await exigerRole("ADMIN");
    const ue = ues.find((u) => u.ecs.some((e) => e.id === Number(params[0])));
    const ec = ue?.ecs.find((e) => e.id === Number(params[0]));
    if (!ue || !ec) throw erreur404();
    const d = corpsObjet(corps) as { intitule?: string; note_minimale?: number; composantes?: { type: string; poids: number }[] };
    if (d.composantes) {
      if (d.composantes.reduce((n, c) => n + Number(c.poids), 0) !== 100) throw erreur400("Données invalides.", { composantes: ["Le total des poids doit être égal à 100."] });
      ec.composantes = d.composantes.map((c) => ({ type: c.type as "CC", poids: Number(c.poids) }));
    }
    if (d.note_minimale !== undefined) ec.note_minimale = Number(d.note_minimale);
    if (d.intitule) ec.intitule = d.intitule;
    return json({ ...ec, ue: ue.id });
  }],
  ["GET", /^\/parametres\/$/, async () => {
    await exigerRole("ADMIN");
    return json(parametres);
  }],
  ["PATCH", /^\/parametres\/$/, async ({ corps }) => {
    await exigerRole("ADMIN");
    const d = corpsObjet(corps);
    const inconnues = Object.keys(d).filter((cle) => !(cle in parametres));
    if (inconnues.length) throw erreur400("Données invalides.", Object.fromEntries(inconnues.map((cle) => [cle, ["Paramètre inconnu."]])));
    for (const [cle, valeur] of Object.entries(d)) parametres[cle] = String(valeur);
    return json(parametres);
  }],
  ["GET", /^\/periodes\/$/, async ({ query }) => {
    await utilisateurCourant();
    return json(paginer(periodes.map((p) => ({ ...p, annee: ANNEE_ACTIVE })), query));
  }],
  ["POST", /^\/periodes\/$/, async ({ corps }) => {
    await exigerRole("SCOLARITE");
    const d = corpsObjet(corps) as Record<string, string | number | null>;
    const erreurs: Record<string, string[]> = {};
    if (!d.debut) erreurs.debut = OBLIGATOIRE;
    if (!d.fin) erreurs.fin = OBLIGATOIRE;
    if (Object.keys(erreurs).length) throw erreur400("Données invalides.", erreurs);
    if (String(d.fin) <= String(d.debut)) throw erreur400("Données invalides.", { fin: ["La fin doit suivre le début."] });
    const periode = { id: compteurs.periode++, type: d.type as "SAISIE", semestre: d.semestre ? Number(d.semestre) : null, debut: String(d.debut), fin: String(d.fin), ouverte: Boolean(d.ouverte) };
    periodes.push(periode);
    return json({ ...periode, annee: ANNEE_ACTIVE }, 201);
  }],
  ["PATCH", /^\/periodes\/(\d+)\/$/, async ({ params, corps }) => {
    await exigerRole("SCOLARITE");
    const p = periodes.find((x) => x.id === Number(params[0]));
    if (!p) throw erreur404();
    const d = corpsObjet(corps) as { ouverte?: boolean; debut?: string; fin?: string };
    const debut = d.debut ?? p.debut;
    const fin = d.fin ?? p.fin;
    if (new Date(fin) <= new Date(debut)) throw erreur400("Données invalides.", { fin: ["La fin doit suivre le début."] });
    Object.assign(p, { debut, fin }, d.ouverte !== undefined ? { ouverte: d.ouverte } : {});
    return json({ ...p, annee: ANNEE_ACTIVE });
  }],
  ["GET", /^\/sections\/$/, async ({ query }) => {
    await exigerRole("SCOLARITE", "ADMIN");
    const niveau = query.get("niveau");
    const type = query.get("type");
    return json(paginer(sections.filter((s) => (!niveau || s.niveau === Number(niveau)) && (!type || s.type === type)), query));
  }],
  ["POST", /^\/sections\/$/, async ({ corps }) => {
    await exigerRole("SCOLARITE");
    const d = corpsObjet(corps) as Record<string, string | number>;
    if (!champObligatoire(d.nom)) throw erreur400("Données invalides.", { nom: OBLIGATOIRE });
    if (sections.some((s) => s.niveau === Number(d.niveau) && s.type === d.type && s.specialite === d.specialite && s.nom === String(d.nom).trim()))
      throw erreur400("Données invalides.", { nom: ["Cette section existe déjà pour cette année et ce niveau."] });
    const nom = String(d.nom).trim();
    const section = { id: compteurs.section++, annee: Number(d.annee) || ANNEE_ACTIVE, niveau: Number(d.niveau), specialite: (d.specialite as "TC") ?? "TC", type: d.type as "CLASSE", nom, libelle: `ITT${d.niveau} · ${nom}` };
    sections.push(section);
    return json(section, 201);
  }],
  ["GET", /^\/affectations\/$/, async ({ query }) => {
    await exigerRole("ADMIN");
    const niveau = query.get("niveau");
    const ec = query.get("ec");
    const enseignant = query.get("enseignant");
    const liste = affectations
      .map(serialiserAffectation)
      .filter((a) => (!niveau || a.section.niveau === Number(niveau)) && (!ec || String(a.ec.id) === ec) && (!enseignant || a.enseignant.id === Number(enseignant)))
      .sort((a, b) => a.section.niveau - b.section.niveau || a.ec.code.localeCompare(b.ec.code) || a.section.type.localeCompare(b.section.type) || a.section.libelle.localeCompare(b.section.libelle));
    return json(paginer(liste, query));
  }],
  ["POST", /^\/affectations\/$/, async ({ corps }) => {
    await exigerRole("ADMIN");
    const d = corpsObjet(corps) as { enseignant?: number; ec?: number; section?: number; intervention?: "CLASSE" | "TP" };
    const erreurs: Record<string, string[]> = {};
    const trouve = ues.find((u) => u.ecs.some((e) => e.id === Number(d.ec)));
    const ec = trouve?.ecs.find((e) => e.id === Number(d.ec));
    const section = sections.find((s) => s.id === Number(d.section));
    if (!ec) erreurs.ec = OBLIGATOIRE;
    if (!section) erreurs.section = OBLIGATOIRE;
    if (!d.enseignant) erreurs.enseignant = OBLIGATOIRE;
    if (!d.intervention) erreurs.intervention = OBLIGATOIRE;
    if (Object.keys(erreurs).length) throw erreur400("Données invalides.", erreurs);
    if ((d.intervention === "CLASSE") !== (section!.type === "CLASSE"))
      erreurs.section = ["Une intervention « Classe » porte sur une classe, une intervention « TP » sur un groupe de TP."];
    else if (Math.ceil(trouve!.semestre / 2) !== section!.niveau) erreurs.section = ["La section n'est pas du niveau de l'EC."];
    if (d.intervention === "TP" && !ec!.composantes.some((c) => c.type === "TP")) erreurs.intervention = ["Cet EC n'a pas de composante TP."];
    if (Object.keys(erreurs).length) throw erreur400("Données invalides.", erreurs);
    if (affectations.some((a) => a.ec === ec!.code && a.section === section!.id)) throw erreur409("Un titulaire existe déjà pour cet EC et cette section.", "titulaire_existant");
    const a = { id: compteurs.affectation++, enseignant: Number(d.enseignant), ec: ec!.code, section: section!.id, intervention: d.intervention! };
    affectations.push(a);
    return json(serialiserAffectation(a), 201);
  }],
  ["DELETE", /^\/affectations\/(\d+)\/$/, async ({ params }) => {
    await exigerRole("ADMIN");
    const a = affectations.find((x) => x.id === Number(params[0]));
    if (!a) throw erreur404();
    affectations.splice(affectations.indexOf(a), 1);
    return sansContenu();
  }],

  // --- Lot 3 (admission, étudiants) ---
  ["GET", /^\/admission\/vague\/$/, () => json({ annee: vague.annee, ouverte: vague.active, fin: vague.fin })],
  ["POST", /^\/admission\/comptes\/$/, ({ corps }) => {
    const d = corpsObjet(corps) as Record<string, string>;
    // RG-ADM-07 : message unique, sans dire si le code est faux ou la période fermée.
    if (!vague.active || d.code_acces?.trim().toUpperCase() !== vague.code)
      throw erreur400("Code d'accès invalide ou admission fermée.", { code_acces: ["Code d'accès invalide ou admission fermée."] }, "code_acces_invalide");
    const erreurs: Record<string, string[]> = {};
    for (const champ of ["nom", "prenoms", "date_naissance", "telephone", "email"]) if (!champObligatoire(d[champ])) erreurs[champ] = OBLIGATOIRE;
    if (d.email && utilisateurs.some((u) => u.email === d.email.trim().toLowerCase())) erreurs.email = ["Un compte utilise déjà cet e-mail."];
    if (!d.mot_de_passe || d.mot_de_passe.length < 8) erreurs.mot_de_passe = ["Le mot de passe doit contenir au moins 8 caractères."];
    if (Object.keys(erreurs).length) throw erreur400("Données invalides.", erreurs);
    const u: UtilisateurSim = { id: compteurs.utilisateur++, email: d.email.trim().toLowerCase(), nom: d.nom.trim().toUpperCase(), prenoms: d.prenoms.trim(), telephone: d.telephone, role: "CANDIDAT", actif: true, mdp_provisoire: false, mot_de_passe: d.mot_de_passe, date_creation: maintenant() };
    utilisateurs.push(u);
    candidatures.push({ id: compteurs.candidature++, utilisateur: u.id, nom: u.nom, prenoms: u.prenoms, date_naissance: d.date_naissance, telephone: d.telephone, email: u.email, statut: "BROUILLON", soumise_le: null, motif: "", pieces: [], historique: [{ le: maintenant(), auteur: nomCourt(u), action: "Compte créé" }] });
    return json({ access: `sim-acces-${u.id}`, refresh: `sim-rafraichissement-${u.id}` }, 201);
  }],
  ["GET", /^\/admission\/vague\/code\/$/, async () => {
    await exigerRole("SCOLARITE");
    return json(codeVague());
  }],
  ["PATCH", /^\/admission\/vague\/code\/$/, async ({ corps }) => {
    await exigerRole("SCOLARITE");
    const d = corpsObjet(corps) as { debut?: string; fin?: string; active?: boolean };
    const debut = d.debut ?? vague.debut;
    const fin = d.fin ?? vague.fin;
    if (new Date(fin) <= new Date(debut)) throw erreur400("Données invalides.", { fin: ["La fin doit suivre le début."] });
    Object.assign(vague, { debut, fin }, d.active !== undefined ? { active: d.active } : {});
    return json(codeVague());
  }],
  ["POST", /^\/admission\/vague\/code\/regenerer\/$/, async () => {
    await exigerRole("SCOLARITE");
    const morceau = (n: number) => Array.from({ length: n }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
    vague.code = `ADM-${morceau(4)}-${String(Math.floor(Math.random() * 90) + 10)}`;
    vague.active = true;
    return json(codeVague());
  }],
  ["GET", /^\/candidatures\/moi\/$/, async () => json(maCandidature(await candidatureCourante()))],
  ["PATCH", /^\/candidatures\/moi\/$/, async ({ corps }) => {
    const c = await candidatureCourante();
    exigerDossierModifiable(c);
    const d = corpsObjet(corps) as Record<string, string>;
    const erreurs: Record<string, string[]> = {};
    for (const champ of ["nom", "prenoms", "date_naissance", "telephone"]) if (champ in d && !champObligatoire(d[champ])) erreurs[champ] = OBLIGATOIRE;
    if (Object.keys(erreurs).length) throw erreur400("Données invalides.", erreurs);
    for (const champ of ["nom", "prenoms", "date_naissance", "telephone"] as const) if (champ in d) c[champ] = champ === "nom" ? d[champ].toUpperCase() : d[champ];
    return json(maCandidature(c));
  }],
  ["POST", /^\/candidatures\/moi\/pieces\/$/, async ({ corps }) => {
    const c = await candidatureCourante();
    exigerDossierModifiable(c);
    if (!(corps instanceof FormData)) throw erreur400("Envoyez un fichier.");
    const type = String(corps.get("type") ?? "");
    const f = corps.get("fichier");
    if (!(f instanceof File)) throw erreur400("Données invalides.", { fichier: ["Choisissez un fichier."] });
    if (!/\.(pdf|jpe?g|png)$/i.test(f.name)) throw erreur400("Données invalides.", { fichier: ["Format refusé : déposez un fichier PDF, JPG ou PNG."] });
    const max = Number(parametres.pieces_taille_max_mo ?? 5);
    if (f.size > max * 1024 * 1024) throw erreur400("Données invalides.", { fichier: [`Le fichier dépasse ${max} Mo. Réduisez sa taille, puis réessayez.`] });
    c.pieces = c.pieces.filter((p) => p.type !== type);
    const piece: PieceSim = { id: compteurs.piece++, type, nom_fichier: f.name, taille: f.size, avis: "A_VERIFIER", motif: "", fichier: f };
    c.pieces.push(piece);
    return json(serialiserPiece(piece), 201);
  }],
  ["DELETE", /^\/candidatures\/moi\/pieces\/(\d+)\/$/, async ({ params }) => {
    const c = await candidatureCourante();
    exigerDossierModifiable(c);
    c.pieces = c.pieces.filter((p) => p.id !== Number(params[0]));
    return sansContenu();
  }],
  ["POST", /^\/candidatures\/moi\/soumettre\/$/, async () => {
    const c = await candidatureCourante();
    exigerDossierModifiable(c);
    const manquantes = TYPES_PIECES.filter((t) => !c.pieces.some((p) => p.type === t.type));
    if (manquantes.length) throw erreur409(`Pièce obligatoire manquante : ${manquantes.map((t) => t.libelle).join(", ")}.`, "piece_manquante");
    const nonConformes = c.pieces.filter((p) => p.avis === "NON_CONFORME");
    if (nonConformes.length) throw erreur409(`Remplacez d'abord les pièces non conformes : ${nonConformes.map((p) => libelleTypePiece(p.type)).join(", ")}.`, "piece_non_conforme");
    c.statut = "SOUMIS";
    c.soumise_le = maintenant();
    c.historique.push({ le: c.soumise_le, auteur: nomCourt(c), action: "Dossier soumis" });
    return json(maCandidature(c));
  }],
  ["GET", /^\/pieces\/(\d+)\/fichier\/$/, async ({ params }) => {
    const u = await exigerRole("CANDIDAT", "SCOLARITE");
    for (const c of candidatures) {
      const p = c.pieces.find((x) => x.id === Number(params[0]));
      if (!p) continue;
      if (u.role === "CANDIDAT" && HORS_LIGNE && c.utilisateur !== u.id) throw erreur403(); // T-AZ-07
      if (p.fichier) return fichier(p.fichier);
      return fichier(p.type === "PHOTO" ? photoExemple() : pdfSimple(libelleTypePiece(p.type), [nomComplet(c), `Fichier d'exemple : ${p.nom_fichier}`]));
    }
    throw erreur404();
  }],
  ["GET", /^\/candidatures\/$/, async ({ query }) => {
    await exigerRole("SCOLARITE");
    const statuts = query.getAll("statut");
    const q = query.get("q");
    const liste = candidatures
      .filter((c) => c.statut !== "BROUILLON" && (!statuts.length || statuts.includes(c.statut)) && contient(nomComplet(c), q))
      .sort((a, b) => (b.soumise_le ?? "").localeCompare(a.soumise_le ?? ""))
      .map(resumeCandidature);
    return json(paginer(liste, query));
  }],
  ["GET", /^\/candidatures\/(\d+)\/$/, async ({ params }) => {
    await exigerRole("SCOLARITE");
    const c = candidatures.find((x) => x.id === Number(params[0]));
    if (!c) throw erreur404();
    return json(detailCandidature(c));
  }],
  ["POST", /^\/candidatures\/(\d+)\/examiner\/$/, async ({ params }) => {
    const u = await exigerRole("SCOLARITE");
    const c = candidatures.find((x) => x.id === Number(params[0]));
    if (!c) throw erreur404();
    if (c.statut !== "SOUMIS") throw erreur409("Ce dossier n'est pas soumis : l'examen ne peut pas commencer.");
    c.statut = "EN_EXAMEN";
    c.historique.push({ le: maintenant(), auteur: nomComplet(u), action: "Examen commencé" });
    return json(detailCandidature(c));
  }],
  ["PATCH", /^\/candidatures\/(\d+)\/pieces\/(\d+)\/$/, async ({ params, corps }) => {
    await exigerRole("SCOLARITE");
    const c = candidatures.find((x) => x.id === Number(params[0]));
    const p = c?.pieces.find((x) => x.id === Number(params[1]));
    if (!c || !p) throw erreur404();
    if (c.statut !== "EN_EXAMEN") throw erreur409("Commencez l'examen du dossier avant de donner un avis.");
    const { avis, motif } = corpsObjet(corps) as { avis?: string; motif?: string };
    if (avis !== "CONFORME" && avis !== "NON_CONFORME") throw erreur400("Données invalides.", { avis: ["Choisissez Conforme ou Non conforme."] });
    if (avis === "NON_CONFORME" && !champObligatoire(motif)) throw erreur400("Données invalides.", { motif: ["Indiquez le motif, visible par le candidat."] });
    p.avis = avis;
    p.motif = avis === "NON_CONFORME" ? motif!.trim() : "";
    return json(serialiserPiece(p));
  }],
  ["POST", /^\/candidatures\/(\d+)\/valider\/$/, async ({ params }) => {
    const u = await exigerRole("SCOLARITE");
    const c = candidatures.find((x) => x.id === Number(params[0]));
    if (!c) throw erreur404();
    if (c.statut !== "EN_EXAMEN") throw erreur409("Seul un dossier en examen peut être validé.");
    // RG-ADM-04 : toutes les pièces obligatoires conformes.
    if (TYPES_PIECES.some((t) => c.pieces.find((p) => p.type === t.type)?.avis !== "CONFORME"))
      throw erreur409("Toutes les pièces obligatoires doivent être conformes pour valider le dossier.", "piece_non_conforme");
    c.statut = "VALIDE";
    c.historique.push({ le: maintenant(), auteur: nomComplet(u), action: "Dossier validé" });
    // RG-ADM-05 : matricule unique, généré par le serveur.
    const matricule = `26T${String(compteurs.matricule++).padStart(3, "0")}`;
    const id = etudiants.length + 1;
    etudiants.push({ id, utilisateur: c.utilisateur, matricule, nom: c.nom, prenoms: c.prenoms, date_naissance: c.date_naissance, email: c.email, telephone: c.telephone, niveau: 1, specialite: "TC", classe: null, groupe_tp: null, inscription: { id: 900 + id, statut: "PROPOSEE", dettes: 0 }, decision_precedente: null });
    return json({ etudiant: { id, matricule, nom: c.nom, prenoms: c.prenoms }, inscription: { id: 900 + id, statut: "PROPOSEE", niveau: 1 } }, 201);
  }],
  ["POST", /^\/candidatures\/(\d+)\/rejeter\/$/, async ({ params, corps }) => {
    const u = await exigerRole("SCOLARITE");
    const c = candidatures.find((x) => x.id === Number(params[0]));
    if (!c) throw erreur404();
    const { motif } = corpsObjet(corps) as { motif?: string };
    if (!champObligatoire(motif)) throw erreur400("Données invalides.", { motif: ["Le motif est obligatoire : il sera visible par le candidat."] });
    if (c.statut !== "EN_EXAMEN") throw erreur409("Seul un dossier en examen peut être rejeté.");
    c.statut = "REJETE";
    c.motif = motif!.trim();
    c.historique.push({ le: maintenant(), auteur: nomComplet(u), action: "Dossier rejeté" });
    return json(detailCandidature(c));
  }],
  ["POST", /^\/candidatures\/(\d+)\/demander-complement\/$/, async ({ params, corps }) => {
    const u = await exigerRole("SCOLARITE");
    const c = candidatures.find((x) => x.id === Number(params[0]));
    if (!c) throw erreur404();
    const { motif } = corpsObjet(corps) as { motif?: string };
    if (!champObligatoire(motif)) throw erreur400("Données invalides.", { motif: ["Le motif est obligatoire : il sera visible par le candidat."] });
    if (c.statut !== "EN_EXAMEN") throw erreur409("Seul un dossier en examen peut faire l'objet d'une demande de complément.");
    c.statut = "COMPLEMENT_DEMANDE";
    c.motif = motif!.trim();
    c.historique.push({ le: maintenant(), auteur: nomComplet(u), action: "Complément demandé" });
    return json(detailCandidature(c));
  }],

  ["POST", /^\/etudiants\/import\/$/, async ({ query, corps }) => {
    await exigerRole("SCOLARITE");
    if (!(corps instanceof FormData) || !(corps.get("fichier") instanceof File)) throw erreur400("Données invalides.", { fichier: ["Joignez un fichier CSV."] });
    const texte = await (corps.get("fichier") as File).text();
    const [entete, ...lignes] = texte.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
    const separateur = (entete ?? "").split(";").length > (entete ?? "").split(",").length ? ";" : ",";
    const colonnes = (entete ?? "").split(separateur).map((c) => c.trim().toLowerCase());
    const manquantes = ["matricule", "nom", "prenoms", "date_naissance", "email", "niveau", "specialite"].filter((c) => !colonnes.includes(c));
    if (manquantes.length) throw erreur400(`Colonnes manquantes : ${manquantes.join(", ")}.`, { fichier: [`Colonnes manquantes : ${manquantes.join(", ")}.`] }, "colonnes_manquantes");
    if (!lignes.length) throw erreur400("Données invalides.", { fichier: ["Le fichier ne contient aucune ligne."] });
    const vus = new Set<string>();
    const rapport: RapportImport = { apercu: query.get("apercu") === "true", annee: "2026-2027", lignes: [], valides: 0, en_erreur: 0 };
    lignes.forEach((brut, i) => {
      const valeurs = brut.split(separateur).map((v) => v.trim());
      const champ = (nom: string) => valeurs[colonnes.indexOf(nom)] ?? "";
      const erreurs: string[] = [];
      const matricule = champ("matricule").toUpperCase();
      if (!/^\d{2}[A-Z]\d{3}$/.test(matricule)) erreurs.push("Matricule invalide (ex. 25T014).");
      else if (vus.has(matricule) || etudiants.some((e) => e.matricule === matricule)) erreurs.push("Ce matricule existe déjà.");
      vus.add(matricule);
      if (!champ("nom") || !champ("prenoms")) erreurs.push("Nom et prénoms obligatoires.");
      if (!/^[^@]+@[^@]+\.[^@]+$/.test(champ("email"))) erreurs.push("Adresse e-mail invalide.");
      if (!/^\d{4}-\d{2}-\d{2}$|^\d{2}\/\d{2}\/\d{4}$/.test(champ("date_naissance"))) erreurs.push("Date de naissance invalide (AAAA-MM-JJ ou JJ/MM/AAAA).");
      if (!["2", "3"].includes(champ("niveau"))) erreurs.push("Niveau 2 ou 3 attendu.");
      if (!["TC", "IR", "RC", "RT"].includes(champ("specialite").toUpperCase())) erreurs.push("Spécialité inconnue (TC, IR, RC ou RT).");
      else if (champ("niveau") === "3" && champ("specialite").toUpperCase() === "TC") erreurs.push("Le niveau 3 n'a pas de tronc commun : IR, RC ou RT.");
      rapport.lignes.push({ ligne: i + 2, matricule, nom_complet: `${champ("nom").toUpperCase()} ${champ("prenoms")}`.trim(), valide: erreurs.length === 0, erreurs });
    });
    rapport.valides = rapport.lignes.filter((l) => l.valide).length;
    rapport.en_erreur = rapport.lignes.length - rapport.valides;
    if (rapport.apercu) return json(rapport);
    if (rapport.en_erreur)
      throw erreur400("Import refusé : corrigez les lignes en erreur (rien n'a été enregistré).", Object.fromEntries(rapport.lignes.filter((l) => !l.valide).map((l) => [`ligne_${l.ligne}`, l.erreurs])), "import_invalide");
    for (const l of rapport.lignes) {
      const [nom, ...prenoms] = l.nom_complet.split(" ");
      const id = etudiants.length + 1;
      etudiants.push({ id, utilisateur: null, matricule: l.matricule, nom, prenoms: prenoms.join(" "), date_naissance: "2004-01-01", email: "", telephone: "", niveau: 2, specialite: "TC", classe: null, groupe_tp: null, inscription: { id: 900 + id, statut: "PROPOSEE", dettes: 0 }, decision_precedente: null });
      l.mot_de_passe_provisoire = `P${Math.random().toString(36).slice(2, 5)}-${Math.random().toString(36).slice(2, 6)}`;
    }
    return json(rapport, 201);
  }],
  ["GET", /^\/etudiants\/$/, async ({ query }) => {
    await exigerRole("SCOLARITE");
    const q = query.get("q");
    const niveau = query.get("niveau");
    const section = query.get("section");
    const liste = etudiants
      .filter((e) => (contient(nomComplet(e), q) || contient(e.matricule, q)) && (!niveau || e.niveau === Number(niveau)) && (!section || e.classe === Number(section) || e.groupe_tp === Number(section)))
      .sort((a, b) => a.nom.localeCompare(b.nom))
      .map(resumeEtudiant);
    return json(paginer(liste, query));
  }],
  ["GET", /^\/etudiants\/(\d+)\/$/, async ({ params }) => {
    await exigerRole("SCOLARITE");
    const e = etudiants.find((x) => x.id === Number(params[0]));
    if (!e) throw erreur404();
    return json(dossierEtudiant(e));
  }],
];

/** Lots 4 à 6, pas encore livrés : toujours simulés avec VITE_SIMULATION=1. */
/** Lots 4 à 6 (notes, inscriptions, rattrapage, clôture, résultats, documents, tableau de bord) : livrés, simulés seulement hors ligne. */
const ROUTES_LOTS_4_6: Route[] = [
  // --- Étudiants et inscriptions (lots 3 et 4) ---
  ["GET", /^\/etudiants\/moi\/resultats\/$/, async ({ query }) => {
    const e = await etudiantCourant();
    const semestres = [e.niveau * 2 - 1, e.niveau * 2];
    const semestre = Number(query.get("semestre") ?? (resultatsPublies.semestres.includes(semestres[1]) ? semestres[1] : semestres[0]));
    if (semestre < 1 || semestre > 6) throw erreur400("Semestre invalide.", { semestre: ["Le semestre va de 1 à 6."] });
    const contexte = { annee: "2026-2027", niveau: e.niveau, specialite: e.specialite, classe: nomSection(e.classe), semestres };
    // RG-NOT-05, T-AZ-06 : seulement les notes publiées.
    if (!resultatsPublies.semestres.includes(semestre) || e.niveau !== 1)
      return json({ semestre, moyenne: null, credits: { acquis: 0, total: 30 }, ues: [], rattrapage: null, decision: null, ...contexte });
    return json({ ...resultatsDe(e), semestre, ...contexte });
  }],
  ["GET", /^\/etudiants\/moi\/releve\/$/, async ({ query }) => {
    const e = await etudiantCourant();
    const semestre = Number(query.get("semestre") ?? 1);
    if (!resultatsPublies.semestres.includes(semestre)) throw erreur404("Aucune note publiée pour ce semestre.");
    const r = resultatsDe(e);
    return fichier(pdfSimple(`Releve de notes - semestre ${semestre}`, [
      `${nomComplet(e)} - matricule ${e.matricule}`,
      `ITT${e.niveau} - annee 2026-2027`,
      "",
      ...r.ues.map((ue) => `UE ${ue.code} (${ue.credits} credits) : ${ue.moyenne?.toFixed(2).replace(".", ",")} - ${ue.validee ? "validee" : "non validee"}`),
      "",
      `Credits acquis : ${r.credits.acquis} / ${r.credits.total}`,
    ]));
  }],
  ["GET", /^\/etudiants\/moi\/attestation\/$/, async () => {
    const e = await etudiantCourant();
    if (e.inscription.statut !== "VALIDEE") throw erreur409("Votre inscription n'est pas encore validée par la scolarité : l'attestation n'est pas disponible.");
    return fichier(pdfSimple("Attestation de scolarite", [
      `Le service de la scolarite atteste que ${nomComplet(e)},`,
      `matricule ${e.matricule}, est inscrit(e) en ITT${e.niveau}`,
      "pour l'annee academique 2026-2027.",
    ]));
  }],
  // --- Tableau de bord (lot 6) ---
  ["GET", /^\/tableau-de-bord\/$/, async () => json(await tableauDeBord())],
  // --- Clôture (lot 5) ---
  ["GET", /^\/annees\/(\d+)\/cloture\/apercu\/$/, async ({ params }) => {
    await exigerRole("SCOLARITE");
    const annee = annees.find((x) => x.id === Number(params[0]))!;
    const suivante = annees.find((x) => x.statut === "PREPARATION");
    const reponse: ApercuCloture = {
      annee: annee.libelle,
      annee_suivante: suivante?.libelle ?? null,
      admis: 241,
      admis_avec_dette: 48,
      redoublants: 23,
      passages_refuses: 2,
      inscriptions_a_creer: 289,
      inscriptions_non_validees: etudiants.filter((e) => e.inscription.statut !== "VALIDEE").length,
      bloquants: [
        { code: "rattrapage_non_termine", detail: "La session de rattrapage n'est pas terminée." },
        { code: "notes_non_publiees", detail: "36 note(s) ne sont pas encore publiées." },
      ],
      etudiants: etudiants
        .filter((e) => e.inscription.statut === "VALIDEE")
        .slice(0, 30)
        .map((e, i) => ({
          matricule: e.matricule,
          nom_complet: nomComplet(e),
          niveau: e.niveau,
          credits: [60, 52, 38][i % 3],
          decision: (["ADMIS", "ADMIS_AVEC_DETTE", "REDOUBLE"] as const)[i % 3],
          niveau_suivant: i % 3 === 2 ? e.niveau : e.niveau < 3 ? e.niveau + 1 : null,
          passage_refuse: false,
          dettes: i % 3 === 1 ? ["IT122"] : [],
        })),
    };
    return json(reponse);
  }],
  ["POST", /^\/annees\/(\d+)\/cloturer\/$/, async ({ params, corps }) => {
    await exigerRole("SCOLARITE");
    const annee = annees.find((x) => x.id === Number(params[0]))!;
    const { confirmation } = corpsObjet(corps) as { confirmation?: string };
    if (confirmation?.trim() !== annee.libelle) throw erreur400("Confirmation incorrecte.", { confirmation: [`Saisissez exactement « ${annee.libelle} » pour confirmer.`] });
    throw erreur409("La session de rattrapage n'est pas terminée.", "rattrapage_non_termine");
  }],
  // --- Mes affectations (lot 4) ---
  ["GET", /^\/affectations\/moi\/$/, async () => {
    const u = await exigerRole("ENSEIGNANT");
    return json(affectations.filter((a) => a.enseignant === u.id).map(serialiserMonAffectation));
  }],

  // --- Notes (lot 4) ---
  ["GET", /^\/affectations\/(\d+)\/notes\/$/, async ({ params, query }) => {
    const u = await exigerRole("ENSEIGNANT");
    const a = affectations.find((x) => x.id === Number(params[0]));
    if (!a) throw erreur404();
    if (a.enseignant !== u.id) throw erreur403(); // T-AZ-03
    const type = (query.get("type") ?? "") as TypeNote;
    const autorises = [...typesAffectation(a), ...(a.intervention === "CLASSE" ? ["RATTRAPAGE" as TypeNote] : [])];
    // RG-NOT-03, T-AZ-04 : TP pour l'encadrant de TP, CC et SN pour le titulaire.
    if (!autorises.includes(type)) throw erreur400(`La composante ${type || "demandée"} n'est pas saisie par cette affectation.`, {}, "type_non_autorise");
    return json(feuilleSaisie(a, type));
  }],
  ["PUT", /^\/affectations\/(\d+)\/notes\/$/, async ({ params, corps }) => {
    const u = await exigerRole("ENSEIGNANT");
    const a = affectations.find((x) => x.id === Number(params[0]));
    if (!a) throw erreur404();
    if (a.enseignant !== u.id) throw erreur403();
    const d = corpsObjet(corps) as { type?: TypeNote; notes?: { ligne: number; valeur: number | null; absent: boolean }[] };
    const type = d.type!;
    const autorises = [...typesAffectation(a), ...(a.intervention === "CLASSE" ? ["RATTRAPAGE" as TypeNote] : [])];
    if (!autorises.includes(type)) throw erreur403();
    const periode = periodes.find((p) => p.type === (type === "RATTRAPAGE" ? "RATTRAPAGE" : "SAISIE") && p.semestre === 1)!;
    // T-AZ-12 : hors période de saisie, refusé.
    if (!periode.ouverte) throw erreur409("La période de saisie est fermée : les notes ne peuvent plus être enregistrées.", "periode_fermee");
    const f = feuille(a.ec, a.section, type);
    // RG-NOT-04, T-AZ-05 : une note soumise est verrouillée.
    if (f.statut === "SOUMISE" || f.statut === "PUBLIEE") throw erreur409("Ces notes sont déjà soumises : elles ne sont plus modifiables.", "notes_soumises");
    const erreurs: Record<string, string[]> = {};
    (d.notes ?? []).forEach((n, i) => {
      if (n.absent || n.valeur === null) return;
      // RG-NOT-01 : de 0 à 20, deux décimales au plus.
      if (n.valeur < 0 || n.valeur > 20) erreurs[`notes[${i}].valeur`] = ["La note doit être comprise entre 0 et 20."];
      else if (Math.round(n.valeur * 100) !== n.valeur * 100) erreurs[`notes[${i}].valeur`] = ["La note a au plus deux décimales."];
    });
    if (Object.keys(erreurs).length) throw new ErreurSimulee(400, "notes_invalides", "Certaines notes sont invalides.", erreurs);
    for (const n of d.notes ?? []) f.valeurs[n.ligne] = { valeur: n.absent ? null : n.valeur, absent: n.absent };
    f.statut = "BROUILLON";
    const le = maintenant();
    dernieresModifications.set(cleFeuille(a.ec, a.section, type), le);
    return json(feuilleSaisie(a, type));
  }],
  ["POST", /^\/affectations\/(\d+)\/notes\/soumettre\/$/, async ({ params, corps }) => {
    const u = await exigerRole("ENSEIGNANT");
    const a = affectations.find((x) => x.id === Number(params[0]));
    if (!a) throw erreur404();
    if (a.enseignant !== u.id) throw erreur403();
    const { type } = corpsObjet(corps) as { type?: TypeNote };
    const periode = periodes.find((p) => p.type === (type === "RATTRAPAGE" ? "RATTRAPAGE" : "SAISIE") && p.semestre === 1)!;
    if (!periode.ouverte) throw erreur409("La période de saisie est fermée.", "periode_fermee");
    const f = feuille(a.ec, a.section, type!);
    if (f.statut === "SOUMISE" || f.statut === "PUBLIEE") throw erreur409("Ces notes sont déjà soumises.", "notes_soumises");
    const manquantes = etudiantsDeSection(a.section).length - compterSaisies(a.ec, a.section, type!);
    if (manquantes > 0) throw erreur409(`${manquantes} ${manquantes > 1 ? "notes manquent" : "note manque"}. Saisissez une note ou ABS pour chaque étudiant, enregistrez, puis soumettez.`, "notes_manquantes");
    f.statut = "SOUMISE";
    f.soumise_le = maintenant();
    return json(feuilleSaisie(a, type!));
  }],
  ["GET", /^\/notes\/a-publier\/$/, async ({ query }) => {
    await exigerRole("SCOLARITE");
    const niveau = query.get("niveau");
    const liste: ComposanteAPublier[] = [];
    for (const [cle, f] of feuilles) {
      if (f.statut !== "SOUMISE") continue;
      const [ecCode, sectionId, type] = cle.split("|");
      const section = sections.find((s) => s.id === Number(sectionId))!;
      if (niveau && section.niveau !== Number(niveau)) continue;
      const { ec } = trouverEc(ecCode)!;
      const a = affectations.find((x) => x.ec === ecCode && x.section === section.id);
      liste.push({
        ec: { id: ec.id, code: ec.code, intitule: ec.intitule, ue: trouverEc(ecCode)!.ue.code },
        section: { id: section.id, libelle: libelleSection(section) },
        type: type as TypeNote,
        soumise_le: f.soumise_le ?? null,
        enseignant: a ? personne(a.enseignant).nom_complet : null,
      });
    }
    liste.sort((x, y) => (x.soumise_le ?? "").localeCompare(y.soumise_le ?? ""));
    return json(liste);
  }],
  ["POST", /^\/notes\/publier\/$/, async ({ corps }) => {
    await exigerRole("SCOLARITE");
    const d = corpsObjet(corps) as { ec?: number; section?: number; type?: TypeNote };
    const ec = ues.flatMap((u) => u.ecs).find((e) => e.id === Number(d.ec));
    if (!ec) throw erreur404();
    const f = feuilles.get(cleFeuille(ec.code, Number(d.section), d.type!));
    if (!f || f.statut !== "SOUMISE") throw erreur409("Cette composante n'est pas soumise : elle ne peut pas être publiée.");
    f.statut = "PUBLIEE";
    return json({ ec: ec.id, section: Number(d.section), type: d.type, statut: f.statut, publiees: etudiantsDeSection(Number(d.section)).length });
  }],
  ["POST", /^\/notes\/(\d+)\/corriger\/$/, async ({ params, corps }) => {
    const u = await exigerRole("SCOLARITE");
    const { valeur, absent, motif } = corpsObjet(corps) as { valeur?: number | null; absent?: boolean; motif?: string };
    if (!champObligatoire(motif)) throw erreur400("Données invalides.", { motif: ["Le motif de la correction est obligatoire."] });
    if (!absent && (valeur === null || valeur === undefined || valeur < 0 || valeur > 20 || Math.round(valeur * 100) !== valeur * 100))
      throw erreur400("Données invalides.", { valeur: ["La note doit être comprise entre 0 et 20, avec deux décimales au plus."] });
    for (const notes of notesPubliees.values()) {
      const note = notes.find((n) => n.id === Number(params[0]));
      if (!note) continue;
      const historique = historiqueNotes.get(note.id) ?? [];
      const correction: CorrectionNote = {
        id: Date.now(),
        ancienne_valeur: note.absent ? null : note.valeur,
        ancien_absent: note.absent,
        nouvelle_valeur: absent ? null : valeur!,
        nouvel_absent: Boolean(absent),
        motif: motif!.trim(),
        auteur: nomComplet(u),
        le: maintenant(),
      };
      historique.unshift(correction);
      historiqueNotes.set(note.id, historique);
      Object.assign(note, { valeur: absent ? null : valeur, absent: Boolean(absent) });
      return json({ note: { id: note.id, ec: note.ec, type: note.type, valeur: note.valeur, absent: note.absent, statut: "PUBLIEE" }, correction });
    }
    throw erreur404();
  }],
  ["GET", /^\/notes\/(\d+)\/historique\/$/, async ({ params }) => {
    await exigerRole("SCOLARITE");
    return json(historiqueNotes.get(Number(params[0])) ?? []);
  }],

  ["GET", /^\/inscriptions\/moi\/courante\/$/, async () => json(monInscription(await etudiantCourant()))],
  ["POST", /^\/inscriptions\/moi\/courante\/confirmer\/$/, async () => {
    const e = await etudiantCourant();
    const periode = periodes.find((p) => p.type === "INSCRIPTION");
    if (!periode?.ouverte) throw erreur409("La période d'inscription est fermée. Adressez-vous à la scolarité.", "periode_fermee");
    if (e.inscription.statut !== "PROPOSEE") throw erreur409("Votre inscription est déjà confirmée.");
    e.inscription.statut = "CONFIRMEE";
    return json(monInscription(e));
  }],
  ["GET", /^\/inscriptions\/$/, async ({ query }) => {
    await exigerRole("SCOLARITE");
    const statut = query.get("statut");
    const niveau = query.get("niveau");
    const q = query.get("q");
    const liste = etudiants
      .filter((e) => (!statut || e.inscription.statut === statut) && (!niveau || e.niveau === Number(niveau)) && (contient(nomComplet(e), q) || contient(e.matricule, q)))
      .sort((a, b) => a.nom.localeCompare(b.nom))
      .map(serialiserInscription);
    return json(paginer(liste, query));
  }],
  ["PATCH", /^\/inscriptions\/(\d+)\/$/, async ({ params, corps }) => {
    await exigerRole("SCOLARITE");
    const e = etudiants.find((x) => x.inscription.id === Number(params[0]));
    if (!e) throw erreur404();
    const d = corpsObjet(corps) as { specialite?: string; classe?: number | null; groupe_tp?: number | null };
    const erreurs: Record<string, string[]> = {};
    if (d.classe !== undefined && d.classe !== null && sections.find((s) => s.id === Number(d.classe))?.niveau !== e.niveau) erreurs.classe = ["Cette classe n'est pas du niveau de l'étudiant."];
    if (d.groupe_tp !== undefined && d.groupe_tp !== null && sections.find((s) => s.id === Number(d.groupe_tp))?.niveau !== e.niveau) erreurs.groupe_tp = ["Ce groupe n'est pas du niveau de l'étudiant."];
    if (Object.keys(erreurs).length) throw erreur400("Données invalides.", erreurs);
    if (d.specialite) e.specialite = d.specialite as "TC";
    if (d.classe !== undefined) e.classe = d.classe === null ? null : Number(d.classe);
    if (d.groupe_tp !== undefined) e.groupe_tp = d.groupe_tp === null ? null : Number(d.groupe_tp);
    return json(monInscription(e));
  }],
  ["POST", /^\/inscriptions\/(\d+)\/valider\/$/, async ({ params }) => {
    await exigerRole("SCOLARITE");
    const e = etudiants.find((x) => x.inscription.id === Number(params[0]));
    if (!e) throw erreur404();
    if (e.inscription.statut !== "CONFIRMEE") throw erreur409("Cette inscription n'est pas confirmée par l'étudiant : elle ne peut pas être validée.");
    e.inscription.statut = "VALIDEE";
    return json(monInscription(e));
  }],

];

/** Routes encore simulées en ligne : aucune depuis le lot 6 (tout le contrat est livré). */
const ROUTES: Route[] = [];

/** Point d'entrée appelé par lib/api.ts ; null = appel laissé à l'API réelle. */
export async function simuler(chemin: string, options: Options): Promise<Response | null> {
  const [chemin_, chaine = ""] = chemin.split("?");
  const methode = options.methode ?? "GET";
  const routes = HORS_LIGNE ? [...ROUTES_LIVREES, ...ROUTES_LOTS_4_6, ...ROUTES] : ROUTES;
  for (const [m, motif, gestionnaire] of routes) {
    if (m !== methode) continue;
    const correspondance = motif.exec(chemin_);
    if (!correspondance) continue;
    await new Promise((r) => setTimeout(r, DELAI_MS));
    try {
      return await gestionnaire({ params: correspondance.slice(1), query: new URLSearchParams(chaine), corps: options.corps });
    } catch (e) {
      if (e instanceof ErreurSimulee) return json({ code: e.code, detail: e.message, erreurs: e.erreurs }, e.statut);
      console.error("[simulation]", e);
      return json({ code: "erreur_serveur", detail: "Erreur interne de la simulation.", erreurs: {} }, 500);
    }
  }
  return null;
}

export { MOT_DE_PASSE_DEMO };
