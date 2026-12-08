import { Menu, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/theme";

/** Utilisateur connecté tel que le renvoie POST /auth/token/ (docs/api.md). Branché au lot 1. */
export type UtilisateurConnecte = {
  nom_court: string;
  role: string;
};

type Props = {
  /** Contexte affiché à gauche : année et semestre, ou matricule pour l'étudiant. */
  contexte?: string;
  utilisateur: UtilisateurConnecte | null;
  onDeconnexion?: () => void;
  onOuvrirMenu: () => void;
};

export function BarreHaut({ contexte, utilisateur, onDeconnexion, onOuvrirMenu }: Props) {
  const { theme, basculer } = useTheme();
  const libelleTheme = theme === "sombre" ? "Passer au thème clair" : "Passer au thème sombre";

  return (
    <header className="flex h-topbar shrink-0 items-center gap-4 border-b border-border bg-surface px-4 sm:px-8">
      <Button variant="icon" size="icon" className="sm:hidden" aria-label="Ouvrir le menu" onClick={onOuvrirMenu}>
        <Menu />
      </Button>

      <p className="min-w-0 truncate text-body-sm text-text-muted">{contexte}</p>

      <div className="ml-auto flex items-center gap-4">
        <Button variant="icon" size="icon" aria-label={libelleTheme} title={libelleTheme} onClick={basculer}>
          {theme === "sombre" ? <Sun /> : <Moon />}
        </Button>

        {utilisateur && (
          <>
            <span className="hidden text-label text-ink sm:inline">{utilisateur.nom_court}</span>
            <Button variant="link" size="inline" onClick={onDeconnexion}>
              Se déconnecter
            </Button>
          </>
        )}
      </div>
    </header>
  );
}
