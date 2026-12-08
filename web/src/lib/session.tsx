import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { appelerApi, enregistrerJetons, EVENEMENT_SESSION_EXPIREE, lireJetons } from "./api";

export type Role = "CANDIDAT" | "ETUDIANT" | "ENSEIGNANT" | "SCOLARITE" | "ADMIN";

/** GET /auth/moi/ (docs/api.md). */
export type Moi = {
  id: number;
  email: string;
  nom: string;
  prenoms: string;
  nom_complet: string;
  nom_court: string;
  telephone: string;
  role: Role;
  role_libelle: string;
  mdp_provisoire: boolean;
  /** Hors contrat : matricule de l'étudiant (contexte de la barre du haut, maquette Mes-notes). */
  matricule?: string;
};

type ReponseConnexion = {
  access: string;
  refresh: string;
  utilisateur: { id: number; role: Role; nom_court: string; mdp_provisoire: boolean };
};

type ContexteSession = {
  utilisateur: Moi | null;
  chargement: boolean;
  connecter: (identifiant: string, motDePasse: string) => Promise<Moi>;
  /** Ouvre la session avec des jetons déjà obtenus (création du compte candidat, F06). */
  ouvrirSession: (jetons: { access: string; refresh: string }) => Promise<Moi>;
  deconnecter: () => void;
};

const Contexte = createContext<ContexteSession | null>(null);
export const CLE_MOI = ["auth", "moi"] as const;

export function FournisseurSession({ children }: { children: ReactNode }) {
  const clientRequetes = useQueryClient();
  const [connecte, setConnecte] = useState(() => lireJetons() !== null);

  const moi = useQuery({
    queryKey: CLE_MOI,
    queryFn: () => appelerApi<Moi>("/auth/moi/"),
    enabled: connecte,
    retry: false,
    staleTime: Infinity,
  });

  const deconnecter = useCallback(() => {
    // F01 : JWT sans état côté serveur ; se déconnecter = oublier les jetons.
    enregistrerJetons(null);
    setConnecte(false);
    clientRequetes.clear();
  }, [clientRequetes]);

  useEffect(() => {
    window.addEventListener(EVENEMENT_SESSION_EXPIREE, deconnecter);
    return () => window.removeEventListener(EVENEMENT_SESSION_EXPIREE, deconnecter);
  }, [deconnecter]);

  // Jetons présents mais refusés (compte désactivé, jeton de rafraîchissement expiré).
  useEffect(() => {
    if (connecte && moi.isError) deconnecter();
  }, [connecte, moi.isError, deconnecter]);

  const connecter = useCallback(
    async (identifiant: string, motDePasse: string) => {
      const reponse = await appelerApi<ReponseConnexion>("/auth/token/", {
        methode: "POST",
        corps: { identifiant, mot_de_passe: motDePasse },
        authentifie: false,
      });
      enregistrerJetons({ access: reponse.access, refresh: reponse.refresh });
      const utilisateur = await clientRequetes.fetchQuery({
        queryKey: CLE_MOI,
        queryFn: () => appelerApi<Moi>("/auth/moi/"),
      });
      setConnecte(true);
      return utilisateur;
    },
    [clientRequetes],
  );

  const ouvrirSession = useCallback(
    async (jetons: { access: string; refresh: string }) => {
      enregistrerJetons(jetons);
      const utilisateur = await clientRequetes.fetchQuery({
        queryKey: CLE_MOI,
        queryFn: () => appelerApi<Moi>("/auth/moi/"),
      });
      setConnecte(true);
      return utilisateur;
    },
    [clientRequetes],
  );

  const valeur = useMemo<ContexteSession>(
    () => ({
      utilisateur: connecte ? (moi.data ?? null) : null,
      chargement: connecte && moi.isPending,
      connecter,
      ouvrirSession,
      deconnecter,
    }),
    [connecte, moi.data, moi.isPending, connecter, ouvrirSession, deconnecter],
  );

  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export function useSession() {
  const contexte = useContext(Contexte);
  if (!contexte) throw new Error("useSession doit être utilisé dans <FournisseurSession>.");
  return contexte;
}
