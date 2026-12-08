import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import { useState } from "react";
import { Chargement, EnTetePage, ErreurChargement, EtatVide } from "@/components/commun";
import { ChampListe } from "@/components/formulaire";
import { Resultats } from "@/components/Resultats";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { appelerApi } from "@/lib/api";
import { useSession } from "@/lib/session";
import type { Resultats as DonneesResultats } from "@/lib/types";
import { useTelechargement } from "./commun";

/** F14 · Mes notes publiées, résultats du semestre et relevé (maquette Mes-notes). */
export function MesNotes() {
  const { utilisateur } = useSession();
  // Sans ?semestre=, le serveur choisit : le 2e semestre du niveau s'il a une note publiée, sinon le 1er.
  const [choisi, setChoisi] = useState<number | null>(null);
  const resultats = useQuery({
    queryKey: ["resultats", "moi", choisi],
    queryFn: () => appelerApi<DonneesResultats>(`/etudiants/moi/resultats/${choisi ? `?semestre=${choisi}` : ""}`),
    placeholderData: keepPreviousData,
  });
  const telecharger = useTelechargement();
  const r = resultats.data;
  const semestre = r?.semestre;
  const publies = (r?.ues.length ?? 0) > 0;

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Mes notes"
        surtitre={r ? [r.niveau ? `ITT${r.niveau}` : null, r.classe, `Semestre ${r.semestre}`, r.annee].filter(Boolean).join(" · ") : undefined}
        action={
          <div className="flex flex-wrap items-end gap-3">
            {r?.semestres && r.semestres.length > 1 && (
              <ChampListe
                libelle="Semestre"
                className="w-40"
                value={String(semestre)}
                onChange={(e) => setChoisi(Number(e.target.value))}
                options={r.semestres.map((s) => ({ valeur: String(s), libelle: `Semestre ${s}` }))}
              />
            )}
            <Button
              disabled={!publies || telecharger.isPending}
              onClick={() => telecharger.mutate({ chemin: `/etudiants/moi/releve/?semestre=${semestre}`, nom: `releve-S${semestre}-${utilisateur?.matricule ?? "etudiant"}.pdf` })}
            >
              {telecharger.isPending ? "Préparation du PDF…" : "Télécharger le relevé"}
            </Button>
          </div>
        }
      />
      {telecharger.error && <Alert variant="danger">{telecharger.error.message}</Alert>}

      {resultats.isPending && <Chargement texte="Chargement de vos résultats…" />}
      {resultats.isError && <ErreurChargement erreur={resultats.error} onReessayer={() => resultats.refetch()} />}
      {r &&
        (publies ? (
          <Resultats resultats={r} />
        ) : (
          <Card>
            <EtatVide icone={BookOpen}>Aucune note publiée pour le semestre {r.semestre}. Vos notes apparaîtront ici dès que la scolarité les publiera.</EtatVide>
          </Card>
        ))}
      <p className="text-caption text-text-muted">Seules les notes publiées par la scolarité apparaissent. Moyennes, crédits et décisions sont calculés par le serveur.</p>
    </div>
  );
}
