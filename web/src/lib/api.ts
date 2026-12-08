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
    this.erreurs = corps.erreurs;
  }
}

function estCorpsErreur(valeur: unknown): valeur is CorpsErreur {
  return typeof valeur === "object" && valeur !== null && "code" in valeur && "detail" in valeur;
}

/** Appelle l'API et renvoie le JSON ; lève une ErreurApi au format commun sinon. */
export async function appelerApi<T>(chemin: string, init?: RequestInit): Promise<T> {
  let reponse: Response;
  try {
    reponse = await fetch(`${API_URL}${chemin}`, {
      ...init,
      headers: { Accept: "application/json", ...init?.headers },
    });
  } catch {
    throw new ErreurApi(0, {
      code: "reseau",
      detail: "Le serveur est injoignable. Vérifiez la connexion au réseau, puis réessayez.",
      erreurs: {},
    });
  }

  if (reponse.status === 204) return undefined as T;
  const corps: unknown = await reponse.json().catch(() => null);

  if (!reponse.ok) {
    throw new ErreurApi(
      reponse.status,
      estCorpsErreur(corps)
        ? corps
        : { code: "erreur_serveur", detail: "Le serveur a renvoyé une réponse inattendue.", erreurs: {} },
    );
  }
  return corps as T;
}
