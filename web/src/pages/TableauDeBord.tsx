import { useQuery } from "@tanstack/react-query";
import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { appelerApi } from "@/lib/api";
import { useSession } from "@/lib/session";

type Sante = { statut: string };

/** Tableau de bord (F15) : contenu par rôle au lot 6. En attendant, il vérifie la liaison avec l'API. */
export function TableauDeBord() {
  const { utilisateur } = useSession();
  const sante = useQuery({
    queryKey: ["sante"],
    queryFn: () => appelerApi<Sante>("/sante/"),
    retry: false,
  });

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1>Tableau de bord</h1>
        <p className="text-text-muted">Bonjour {utilisateur?.nom_court}. Bienvenue sur SIGIS.</p>
      </header>

      <section className="max-w-md rounded-lg border border-border bg-surface p-4">
        <p className="text-caption text-text-muted">Serveur SIGIS</p>
        {sante.isPending && (
          <p className="mt-2 flex items-center gap-2 text-body-sm text-text-muted" role="status">
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
            Vérification en cours…
          </p>
        )}
        {sante.isSuccess && (
          <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-success-bg px-3 py-1 text-label text-success">
            <CircleCheck className="size-4" aria-hidden />
            Le serveur répond
          </p>
        )}
        {sante.isError && (
          <div className="mt-2 flex items-start gap-2 rounded-md bg-danger-bg p-3 text-body-sm text-danger" role="alert">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>{sante.error.message}</p>
          </div>
        )}
      </section>
    </div>
  );
}
