import * as React from "react";
import { cn } from "@/lib/utils";

/** Carte : surface, bordure border, radius-lg, padding space-4, sans ombre. */
function Card({ className, ...props }: React.ComponentProps<"section">) {
  return <section className={cn("rounded-lg border border-border bg-surface p-4", className)} {...props} />;
}

function CardTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return <h3 className={cn("text-h3", className)} {...props} />;
}

/** Carte de chiffre clé : libellé caption en text-muted, chiffre h2 en ink. */
function CarteChiffre({ libelle, valeur, className }: { libelle: string; valeur: React.ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <p className="text-caption text-text-muted">{libelle}</p>
      <p className="mt-1 font-display text-h2 text-ink">{valeur}</p>
    </Card>
  );
}

export { Card, CardTitle, CarteChiffre };
