import { useId, type ComponentProps, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type ProprietesChamp = {
  libelle: string;
  aide?: ReactNode;
  /** Messages renvoyés par l'API dans `erreurs[champ]`. */
  erreurs?: string[];
  className?: string;
};

/** Libellé, contrôle, aide et message d'erreur sous le champ (design system, « Champ »). */
function Cadre({
  id,
  libelle,
  aide,
  erreurs,
  className,
  children,
}: ProprietesChamp & { id: string; children: ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id}>{libelle}</Label>
      {children}
      {aide && !erreurs?.length && (
        <p id={`${id}-aide`} className="text-caption text-text-muted">
          {aide}
        </p>
      )}
      {erreurs?.map((message) => (
        <p key={message} id={`${id}-erreur`} className="text-caption text-danger">
          {message}
        </p>
      ))}
    </div>
  );
}

export function ChampTexte({ libelle, aide, erreurs, className, ...props }: ProprietesChamp & ComponentProps<typeof Input>) {
  const id = useId();
  const enErreur = Boolean(erreurs?.length);
  return (
    <Cadre id={id} libelle={libelle} aide={aide} erreurs={erreurs} className={className}>
      <Input
        id={id}
        aria-invalid={enErreur || undefined}
        aria-describedby={enErreur ? `${id}-erreur` : aide ? `${id}-aide` : undefined}
        {...props}
      />
    </Cadre>
  );
}

export function ChampListe({
  libelle,
  aide,
  erreurs,
  className,
  options,
  ...props
}: ProprietesChamp & ComponentProps<"select"> & { options: { valeur: string; libelle: string }[] }) {
  const id = useId();
  const enErreur = Boolean(erreurs?.length);
  return (
    <Cadre id={id} libelle={libelle} aide={aide} erreurs={erreurs} className={className}>
      <select
        id={id}
        aria-invalid={enErreur || undefined}
        className="h-control w-full cursor-pointer rounded-sm border border-border bg-surface px-3 text-body text-ink focus-visible:border-action disabled:cursor-not-allowed disabled:opacity-40 aria-invalid:border-danger"
        {...props}
      >
        {options.map((option) => (
          <option key={option.valeur} value={option.valeur}>
            {option.libelle}
          </option>
        ))}
      </select>
    </Cadre>
  );
}
