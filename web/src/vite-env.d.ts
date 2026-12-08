/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Adresse de l'API ; par défaut /api/v1, relayée par nginx. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
