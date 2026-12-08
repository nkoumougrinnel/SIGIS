import { LoaderCircle, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Ton } from "@/lib/libelles";
import { cn } from "@/lib/utils";

/** En-tête d'écran : fil d'Ariane ou surtitre, titre h1, phrase d'aide, action principale à droite. */
export function EnTetePage({
  titre,
  description,
  action,
  filAriane,
  surtitre,
}: {
  titre: string;
  description?: ReactNode;
  action?: ReactNode;
  filAriane?: { libelle: string; chemin: string; courant: string };
  surtitre?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        {filAriane && (
          <nav aria-label="Fil d'Ariane" className="text-body-sm text-text-muted">
            <Link to={filAriane.chemin} className="font-semibold text-action underline underline-offset-4 hover:text-action-hover">
              {filAriane.libelle}
            </Link>
            <span aria-hidden className="mx-2">
              ›
            </span>
            <span aria-current="page">{filAriane.courant}</span>
          </nav>
        )}
        {surtitre && <p className="text-body-sm text-text-muted">{surtitre}</p>}
        <h1>{titre}</h1>
        {description && <p className="text-text-muted">{description}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-3">{action}</div>}
    </header>
  );
}

/** État vide : icône Lucide, une phrase qui explique, l'action pour commencer. */
export function EtatVide({ icone: Icone, children, action }: { icone: LucideIcon; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <Icone className="size-8 text-text-muted" aria-hidden />
      <div className="max-w-md text-text-muted">{children}</div>
      {action}
    </div>
  );
}

export function Chargement({ texte = "Chargement…", className }: { texte?: string; className?: string }) {
  return (
    <p className={cn("flex items-center gap-2 px-4 py-6 text-body-sm text-text-muted", className)} role="status">
      <LoaderCircle className="size-4 animate-spin" aria-hidden />
      {texte}
    </p>
  );
}

/** Erreur de chargement, avec un bouton pour réessayer. */
export function ErreurChargement({ erreur, onReessayer }: { erreur: Error; onReessayer?: () => void }) {
  return (
    <div className="p-4">
      <Alert variant="danger">
        <p>{erreur.message}</p>
        {onReessayer && (
          <Button variant="link" size="inline" className="mt-1 text-danger" onClick={onReessayer}>
            Réessayer
          </Button>
        )}
      </Alert>
    </div>
  );
}

export const TAILLE_PAGE = 20; // docs/api.md : 20 par page.

/** Pagination : « 1 à 20 sur 32 » à gauche, Précédent / Suivant à droite. */
export function Pagination({
  page,
  total,
  onPage,
  unite,
  taille = TAILLE_PAGE,
  className,
}: {
  page: number;
  total: number;
  onPage: (page: number) => void;
  unite?: [string, string];
  taille?: number;
  className?: string;
}) {
  const debut = total === 0 ? 0 : (page - 1) * taille + 1;
  const fin = Math.min(page * taille, total);
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-4 border-t border-border px-4 py-3", className)}>
      <p className="text-body-sm text-text-muted">
        {debut} à {fin} sur {total}
        {unite && ` ${total > 1 ? unite[1] : unite[0]}`}
      </p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          ‹ Précédent
        </Button>
        <Button variant="outline" size="sm" disabled={fin >= total} onClick={() => onPage(page + 1)}>
          Suivant ›
        </Button>
      </div>
    </div>
  );
}

/** Onglets : l'onglet actif est souligné en action (design system, « Onglets »). */
export function Onglets<T extends string>({
  onglets,
  actif,
  onChange,
  libelle,
  className,
}: {
  onglets: { valeur: T; libelle: ReactNode }[];
  actif: T;
  onChange: (valeur: T) => void;
  libelle: string;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={libelle} className={cn("flex gap-1 overflow-x-auto border-b border-border", className)}>
      {onglets.map((onglet) => (
        <button
          key={onglet.valeur}
          type="button"
          role="tab"
          aria-selected={actif === onglet.valeur}
          onClick={() => onChange(onglet.valeur)}
          className={cn(
            "-mb-px h-control shrink-0 cursor-pointer border-b-2 px-3 text-label whitespace-nowrap transition-colors",
            actif === onglet.valeur ? "border-action text-action" : "border-transparent text-text-muted hover:text-ink",
          )}
        >
          {onglet.libelle}
        </button>
      ))}
    </div>
  );
}

/** Badge d'un statut connu (lib/libelles) : libellé toujours écrit. */
export function BadgeStatut({ statut, className }: { statut: { libelle: string; ton: Ton }; className?: string }) {
  return (
    <Badge variant={statut.ton} className={className}>
      {statut.libelle}
    </Badge>
  );
}

/**
 * Fenêtre de confirmation : titre qui nomme l'action, conséquences, bouton qui la répète.
 * `danger` pour une action irréversible (rejet, clôture).
 */
export function FenetreConfirmation({
  ouverte,
  onFermer,
  titre,
  description,
  children,
  libelleAction,
  libelleEnCours,
  danger = false,
  enCours = false,
  desactive = false,
  erreur,
  onConfirmer,
}: {
  ouverte: boolean;
  onFermer: () => void;
  titre: string;
  description?: ReactNode;
  children?: ReactNode;
  libelleAction: string;
  libelleEnCours?: string;
  danger?: boolean;
  enCours?: boolean;
  desactive?: boolean;
  erreur?: Error | null;
  onConfirmer: () => void;
}) {
  return (
    <Dialog open={ouverte} onOpenChange={(ouvert) => !ouvert && onFermer()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{titre}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {erreur && <Alert variant="danger">{erreur.message}</Alert>}
        {children}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Annuler</Button>
          </DialogClose>
          <Button variant={danger ? "destructive" : "default"} disabled={enCours || desactive} onClick={onConfirmer}>
            {enCours ? (libelleEnCours ?? "Enregistrement…") : libelleAction}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Classes communes des tableaux (design system, « Tableau »). */
export const tableau = {
  table: "w-full text-left text-body-sm",
  thead: "sticky top-0 bg-bg",
  th: "px-4 py-3 font-semibold text-ink",
  thNombre: "px-4 py-3 text-right font-semibold text-ink",
  ligne: "h-row border-b border-border last:border-0",
  td: "px-4 py-2 text-text",
  tdNombre: "px-4 py-2 text-right text-text tabular-nums",
};

/** Liste de définitions en lecture seule (identité, informations). */
export function ListeInfos({ lignes }: { lignes: { libelle: string; valeur: ReactNode }[] }) {
  return (
    <dl className="border-t border-border">
      {lignes.map(({ libelle, valeur }) => (
        <div key={libelle} className="flex min-h-row items-center justify-between gap-4 border-b border-border py-2">
          <dt className="text-body-sm text-text-muted">{libelle}</dt>
          <dd className="text-right text-label break-words text-ink">{valeur}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Historique : date en caption, auteur, action (design system, « Historique »). */
export function Historique({ evenements }: { evenements: { le: string; auteur: string; action: ReactNode; detail?: ReactNode }[] }) {
  if (!evenements.length) return <p className="text-body-sm text-text-muted">Aucun événement pour l'instant.</p>;
  return (
    <ol className="flex flex-col gap-3">
      {evenements.map((e, i) => (
        <li key={i} className="border-l-2 border-border pl-3">
          <p className="text-caption text-text-muted">{e.le}</p>
          <p className="text-body-sm text-text">
            {e.action} · <span className="text-text-muted">{e.auteur}</span>
          </p>
          {e.detail}
        </li>
      ))}
    </ol>
  );
}

/** Hook minimal pour une fenêtre ouverte sur un élément. */
export function useFenetre<T>() {
  const [cible, setCible] = useState<T | null>(null);
  return { cible, ouvrir: setCible, fermer: () => setCible(null), ouverte: cible !== null };
}
