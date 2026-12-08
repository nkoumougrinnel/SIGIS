import { NavLink } from "react-router";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useSession } from "@/lib/session";
import { entreeMonCompte, entreesDuRole, type EntreeMenu } from "./navigation";

type Props = {
  /** Tablette : icônes seules, libellés en info-bulle (design system, « Responsive »). */
  compact?: boolean;
  /** Appelé après un clic, pour refermer le menu sur mobile. */
  onNaviguer?: () => void;
  className?: string;
};

export function MenuLateral({ compact = false, onNaviguer, className }: Props) {
  const { utilisateur } = useSession();
  return (
    <nav aria-label="Menu principal" className={cn("flex h-full flex-col bg-nav-bg px-3 pb-6", className)}>
      <div className={cn("flex h-topbar shrink-0 items-center", compact ? "justify-center" : "px-3")}>
        <img
          src={compact ? "/symbole-theme-sombre.svg" : "/logo-theme-sombre.svg"}
          alt="SIGIS"
          className={compact ? "h-9" : "h-14"}
        />
      </div>

      <ul className="mt-6 flex flex-col gap-2">
        {entreesDuRole(utilisateur?.role).map((entree) => (
          <li key={entree.chemin}>
            <LienMenu entree={entree} compact={compact} onNaviguer={onNaviguer} />
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-6">
        <LienMenu entree={entreeMonCompte} compact={compact} onNaviguer={onNaviguer} />
      </div>
    </nav>
  );
}

function LienMenu({ entree, compact, onNaviguer }: { entree: EntreeMenu; compact: boolean; onNaviguer?: () => void }) {
  const Icone = entree.icone;
  const lien = (
    <NavLink
      to={entree.chemin}
      end={entree.chemin === "/"}
      onClick={onNaviguer}
      aria-label={compact ? entree.libelle : undefined}
      className={({ isActive }) =>
        cn(
          "relative flex min-h-control items-center gap-3 rounded-md px-3 py-2 text-body text-nav-text transition-colors",
          "hover:bg-nav-active-bg hover:text-nav-text-active",
          compact && "justify-center px-0",
          isActive &&
            "bg-nav-active-bg font-semibold text-nav-text-active before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:rounded-l-md before:bg-nav-indicator",
        )
      }
    >
      <Icone className="size-5 shrink-0" aria-hidden />
      {!compact && <span>{entree.libelle}</span>}
    </NavLink>
  );

  if (!compact) return lien;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{lien}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {entree.libelle}
      </TooltipContent>
    </Tooltip>
  );
}
