/** Adresse de l'API : VITE_API_URL, par défaut /api/v1 derrière nginx (CLAUDE.md, « Web »). */
export const API_URL = (import.meta.env.VITE_API_URL ?? "/api/v1").replace(/\/$/, "");

/** Format commun des erreurs de l'API (docs/api.md, « Conventions »). */
export type CorpsErreur = {
  code: string;
  detail: string;
  erreurs: Record<string, string[]>;
};

export class ErreurApi extends Error {
  readonly statut: number;
  readonly code: string;
  readonly erreurs: Record<string, string[]>;

  constructor(statut: number, corps: CorpsErreur) {
    super(corps.detail);
    this.name = "ErreurApi";
    this.statut = statut;
    this.code = corps.code;
    this.erreurs = corps.erreurs ?? {};
  }
}

/** Page paginée (docs/api.md : ?page=, 20 par page). */
export type Page<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

// --- Jetons JWT ------------------------------------------------------------

type Jetons = { access: string; refresh: string };
const CLE_JETONS = "sigis-jetons";

export function lireJetons(): Jetons | null {
  try {
    const brut = localStorage.getItem(CLE_JETONS);
    return brut ? (JSON.parse(brut) as Jetons) : null;
  } catch {
    return null;
  }
}

export function enregistrerJetons(jetons: Jetons | null) {
  if (jetons) localStorage.setItem(CLE_JETONS, JSON.stringify(jetons));
  else localStorage.removeItem(CLE_JETONS);
}

/** Émis quand la session ne peut plus être prolongée : le fournisseur de session renvoie à la connexion. */
export const EVENEMENT_SESSION_EXPIREE = "sigis:session-expiree";

let rafraichissementEnCours: Promise<boolean> | null = null;

/** POST /auth/token/refresh/ ; un seul appel à la fois, partagé par les requêtes en attente. */
function rafraichirAcces(): Promise<boolean> {
  rafraichissementEnCours ??= (async () => {
    const jetons = lireJetons();
    if (!jetons) return false;
    try {
      const reponse = await fetch(`${API_URL}/auth/token/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ refresh: jetons.refresh }),
      });
      if (!reponse.ok) return false;
      const { access } = (await reponse.json()) as { access: string };
      enregistrerJetons({ ...jetons, access });
      return true;
    } catch {
      return false;
    }
  })().finally(() => {
    rafraichissementEnCours = null;
  });
  return rafraichissementEnCours;
}

// --- Appels ------------------------------------------------------------------

export type Options = {
  methode?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  /** Objet envoyé en JSON, ou FormData pour un envoi de fichier (multipart). */
  corps?: unknown;
  /** Faux pour la connexion : n'envoie pas de jeton et ne tente pas de rafraîchissement. */
  authentifie?: boolean;
};

function estCorpsErreur(valeur: unknown): valeur is CorpsErreur {
  return typeof valeur === "object" && valeur !== null && "code" in valeur && "detail" in valeur;
}

async function envoyer(chemin: string, { methode = "GET", corps, authentifie = true }: Options): Promise<Response> {
  const entetes: Record<string, string> = { Accept: "application/json" };
  const multipart = corps instanceof FormData;
  // Multipart : le navigateur pose lui-même Content-Type avec la frontière.
  if (corps !== undefined && !multipart) entetes["Content-Type"] = "application/json";
  const jetons = authentifie ? lireJetons() : null;
  if (jetons) entetes.Authorization = `Bearer ${jetons.access}`;
  try {
    return await fetch(`${API_URL}${chemin}`, {
      method: methode,
      headers: entetes,
      body: corps === undefined ? undefined : multipart ? corps : JSON.stringify(corps),
    });
  } catch {
    throw new ErreurApi(0, {
      code: "reseau",
      detail: "Le serveur est injoignable. Vérifiez la connexion au réseau, puis réessayez.",
      erreurs: {},
    });
  }
}

// --- Simulation ----------------------------------------------------------------

/**
 * VITE_SIMULATION=1 (avec VITE_SIMULATION_HORS_LIGNE=1) : les appels sont servis par
 * src/simulation (réponses conformes à docs/api.md), pour travailler sans serveur.
 * Désactivée par défaut : le build de production appelle toujours l'API réelle.
 */
export const SIMULATION = import.meta.env.VITE_SIMULATION === "1";

async function reponseSimulee(chemin: string, options: Options): Promise<Response | null> {
  if (!SIMULATION) return null;
  const { simuler } = await import("@/simulation");
  return simuler(chemin, options);
}

async function obtenirReponse(chemin: string, options: Options): Promise<Response> {
  const simulee = await reponseSimulee(chemin, options);
  if (simulee) return simulee;

  let reponse = await envoyer(chemin, options);
  // Jeton d'accès expiré (30 min) : on le renouvelle une fois avec le jeton de rafraîchissement.
  if (reponse.status === 401 && options.authentifie !== false && lireJetons()) {
    if (await rafraichirAcces()) {
      reponse = await envoyer(chemin, options);
    } else {
      enregistrerJetons(null);
      window.dispatchEvent(new Event(EVENEMENT_SESSION_EXPIREE));
    }
  }
  return reponse;
}

async function lireErreur(reponse: Response): Promise<ErreurApi> {
  const corps: unknown = await reponse.json().catch(() => null);
  return new ErreurApi(
    reponse.status,
    estCorpsErreur(corps)
      ? corps
      : { code: "erreur_serveur", detail: "Le serveur a renvoyé une réponse inattendue.", erreurs: {} },
  );
}

/** Appelle l'API et renvoie le JSON ; lève une ErreurApi au format commun sinon. */
export async function appelerApi<T>(chemin: string, options: Options = {}): Promise<T> {
  const reponse = await obtenirReponse(chemin, options);
  if (!reponse.ok) throw await lireErreur(reponse);
  if (reponse.status === 204) return undefined as T;
  return (await reponse.json().catch(() => null)) as T;
}

/** Télécharge un fichier protégé (PDF, pièce) avec le jeton ; lève une ErreurApi sinon. */
export async function telechargerFichier(chemin: string): Promise<Blob> {
  const reponse = await obtenirReponse(chemin, {});
  if (!reponse.ok) throw await lireErreur(reponse);
  return reponse.blob();
}

/** Télécharge un fichier et le propose à l'enregistrement sous le nom donné. */
export async function enregistrerFichier(chemin: string, nom: string): Promise<void> {
  const blob = await telechargerFichier(chemin);
  const url = URL.createObjectURL(blob);
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nom;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Toutes les pages d'une liste paginée (listes de choix : enseignants, sections). */
export async function toutesLesPages<T>(chemin: string): Promise<T[]> {
  const separateur = chemin.includes("?") ? "&" : "?";
  const resultats: T[] = [];
  for (let page = 1; page <= 50; page++) {
    const reponse = await appelerApi<Page<T> | T[]>(`${chemin}${separateur}page=${page}`);
    if (Array.isArray(reponse)) return reponse;
    resultats.push(...reponse.results);
    if (!reponse.next) break;
  }
  return resultats;
}
