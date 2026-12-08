import { LayoutDashboard, UserRound, type LucideIcon } from "lucide-react";

export type EntreeMenu = {
  libelle: string;
  chemin: string;
  icone: LucideIcon;
};

/**
 * Entrées du menu latéral. « Tableau de bord » vient toujours en premier ; les
 * écrans de chaque rôle s'ajoutent entre les deux avec leur lot.
 */
export const entreesPrincipales: EntreeMenu[] = [
  { libelle: "Tableau de bord", chemin: "/", icone: LayoutDashboard },
];

/** « Mon compte » est toujours en bas du menu, pour tous les rôles. */
export const entreeMonCompte: EntreeMenu = { libelle: "Mon compte", chemin: "/mon-compte", icone: UserRound };
