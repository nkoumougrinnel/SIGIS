import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type ChoixTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const options: { valeur: ChoixTheme; libelle: string; icone: typeof Sun }[] = [
  { valeur: "clair", libelle: "Clair", icone: Sun },
  { valeur: "sombre", libelle: "Sombre", icone: Moon },
  { valeur: "systeme", libelle: "Système", icone: Monitor },
];

/** Mon compte (F01) : informations et mot de passe au lot 1. Au lot 0, le choix du thème. */
export function MonCompte() {
  const { choix, choisir } = useTheme();

  return (
    <div className="flex flex-col gap-6">
      <h1>Mon compte</h1>

      <section className="max-w-md rounded-lg border border-border bg-surface p-4">
        <h3>Apparence</h3>
        <p className="mt-1 text-body-sm text-text-muted">Le thème « Système » suit le réglage de votre appareil.</p>

        <div role="radiogroup" aria-label="Thème" className="mt-4 inline-flex gap-1 rounded-md bg-neutral-bg p-1">
          {options.map(({ valeur, libelle, icone: Icone }) => (
            <button
              key={valeur}
              type="button"
              role="radio"
              aria-checked={choix === valeur}
              onClick={() => choisir(valeur)}
              className={cn(
                "inline-flex h-9 cursor-pointer items-center gap-2 rounded-sm px-3 text-label text-text-muted transition-colors",
                choix === valeur ? "bg-surface text-ink shadow-sm" : "hover:text-ink",
              )}
            >
              <Icone className="size-4" aria-hidden />
              {libelle}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
