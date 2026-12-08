import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { useSession, type Role } from "@/lib/session";

function Chargement() {
  return (
    <div className="flex h-dvh items-center justify-center bg-bg text-text-muted" role="status">
      <LoaderCircle className="size-6 animate-spin" aria-hidden />
      <span className="sr-only">Chargement…</span>
    </div>
  );
}

/**
 * Écrans connectés : renvoie à la connexion sans session. Tant que le mot de passe
 * est provisoire (RG-ADM-08), seul « Mon compte » est accessible.
 */
export function RouteConnectee({ children }: { children?: ReactNode }) {
  const { utilisateur, chargement } = useSession();
  const { pathname } = useLocation();

  if (chargement) return <Chargement />;
  if (!utilisateur) return <Navigate to="/connexion" replace state={{ depuis: pathname }} />;
  if (utilisateur.mdp_provisoire && pathname !== "/mon-compte") return <Navigate to="/mon-compte" replace />;
  return children ?? <Outlet />;
}

/** Écran réservé à certains rôles. Le serveur vérifie de toute façon (403) ; ici on évite un écran vide. */
export function RouteRole({ roles }: { roles: Role[] }) {
  const { utilisateur } = useSession();
  if (!utilisateur || !roles.includes(utilisateur.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}

/** Page de connexion : inutile si déjà connecté. */
export function RoutePublique({ children }: { children: ReactNode }) {
  const { utilisateur, chargement } = useSession();
  const { state } = useLocation() as { state: { depuis?: string } | null };
  if (chargement) return <Chargement />;
  // Après la connexion : retour à la page demandée (RouteConnectee gère le mot de passe provisoire).
  if (utilisateur) return <Navigate to={state?.depuis ?? "/"} replace />;
  return children;
}
