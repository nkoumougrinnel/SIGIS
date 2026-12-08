import {
  CalendarDays,
  LayoutDashboard,
  Link2,
  Network,
  UserRound,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/session";

export type EntreeMenu = {
  libelle: string;
  chemin: string;
  icone: LucideIcon;
  /** Rôles qui voient l'entrée ; absent = tous. */
  roles?: Role[];
};

/**
 * Entrées du menu latéral, dans l'ordre d'affichage (une par écran du rôle).
 * « Tableau de bord » vient toujours en premier.
 */
const entrees: EntreeMenu[] = [
  { libelle: "Tableau de bord", chemin: "/", icone: LayoutDashboard },
  // Administrateur (maquettes Admin-*)
  { libelle: "Année académique", chemin: "/annee", icone: CalendarDays, roles: ["ADMIN"] },
  { libelle: "Structure pédagogique", chemin: "/structure", icone: Network, roles: ["ADMIN"] },
  { libelle: "Affectations", chemin: "/affectations", icone: Link2, roles: ["ADMIN"] },
  { libelle: "Comptes du personnel", chemin: "/comptes", icone: UsersRound, roles: ["ADMIN"] },
];

export function entreesDuRole(role: Role | undefined): EntreeMenu[] {
  return entrees.filter((entree) => !entree.roles || (role !== undefined && entree.roles.includes(role)));
}

/** « Mon compte » est toujours en bas du menu, pour tous les rôles. */
export const entreeMonCompte: EntreeMenu = { libelle: "Mon compte", chemin: "/mon-compte", icone: UserRound };
