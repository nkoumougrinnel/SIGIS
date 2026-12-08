import { LayoutDashboard, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import type { Role } from "@/lib/session";

export type EntreeMenu = {
  libelle: string;
  chemin: string;
  icone: LucideIcon;
  /** Rôles qui voient l'entrée ; absent = tous. */
  roles?: Role[];
};

/**
 * Entrées du menu latéral, dans l'ordre d'affichage. « Tableau de bord » vient
 * toujours en premier ; les écrans de chaque rôle s'ajoutent avec leur lot.
 */
const entrees: EntreeMenu[] = [
  { libelle: "Tableau de bord", chemin: "/", icone: LayoutDashboard },
  { libelle: "Comptes du personnel", chemin: "/comptes", icone: UsersRound, roles: ["ADMIN"] },
];

export function entreesDuRole(role: Role | undefined): EntreeMenu[] {
  return entrees.filter((entree) => !entree.roles || (role !== undefined && entree.roles.includes(role)));
}

/** « Mon compte » est toujours en bas du menu, pour tous les rôles. */
export const entreeMonCompte: EntreeMenu = { libelle: "Mon compte", chemin: "/mon-compte", icone: UserRound };
