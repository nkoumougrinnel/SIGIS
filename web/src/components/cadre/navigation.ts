import {
  BookOpen,
  CalendarDays,
  FileCheck2,
  FileText,
  FolderOpen,
  KeyRound,
  LayoutDashboard,
  Link2,
  Lock,
  Network,
  SquareCheckBig,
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
  // Scolarité (maquette Examen-dossiers)
  { libelle: "Dossiers d'admission", chemin: "/dossiers", icone: FileCheck2, roles: ["SCOLARITE"] },
  { libelle: "Étudiants", chemin: "/etudiants", icone: UsersRound, roles: ["SCOLARITE"] },
  { libelle: "Inscriptions", chemin: "/inscriptions", icone: SquareCheckBig, roles: ["SCOLARITE"] },
  { libelle: "Notes", chemin: "/notes", icone: BookOpen, roles: ["SCOLARITE"] },
  { libelle: "Périodes", chemin: "/periodes", icone: CalendarDays, roles: ["SCOLARITE"] },
  { libelle: "Code d'accès", chemin: "/code-acces", icone: KeyRound, roles: ["SCOLARITE"] },
  { libelle: "Clôture", chemin: "/cloture", icone: Lock, roles: ["SCOLARITE"] },
  // Enseignant
  { libelle: "Mes affectations", chemin: "/mes-affectations", icone: BookOpen, roles: ["ENSEIGNANT"] },
  // Étudiant (maquette Mes-notes)
  { libelle: "Mes notes", chemin: "/mes-notes", icone: BookOpen, roles: ["ETUDIANT"] },
  { libelle: "Mon inscription", chemin: "/mon-inscription", icone: SquareCheckBig, roles: ["ETUDIANT"] },
  { libelle: "Mes documents", chemin: "/mes-documents", icone: FileText, roles: ["ETUDIANT"] },
  // Candidat
  { libelle: "Mon dossier", chemin: "/mon-dossier", icone: FolderOpen, roles: ["CANDIDAT"] },
];

export function entreesDuRole(role: Role | undefined): EntreeMenu[] {
  return entrees.filter((entree) => !entree.roles || (role !== undefined && entree.roles.includes(role)));
}

/** « Mon compte » est toujours en bas du menu, pour tous les rôles. */
export const entreeMonCompte: EntreeMenu = { libelle: "Mon compte", chemin: "/mon-compte", icone: UserRound };
