/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Adresse de l'API ; par défaut /api/v1, relayée par nginx. */
  readonly VITE_API_URL?: string;
  /** "1" : simule les lots 2 à 6 du backend (src/simulation). Désactivée par défaut. */
  readonly VITE_SIMULATION?: string;
  /** "1" (avec VITE_SIMULATION) : simule aussi les lots livrés, connexion comprise, pour travailler sans serveur. */
  readonly VITE_SIMULATION_HORS_LIGNE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
