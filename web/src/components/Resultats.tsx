import { TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CarteChiffre } from "@/components/ui/card";
import { formaterCredits, formaterDate, formaterNote, formaterSeuil } from "@/lib/format";
import { DECISION } from "@/lib/libelles";
import type { Resultats as DonneesResultats } from "@/lib/types";
import { BadgeStatut } from "./commun";

/**
 * Résultats d'un semestre tels que le serveur les renvoie (F13, F14) : moyennes,
 * crédits, validations et rattrapage viennent tous de l'API (RG-VAL-10).
 */
export function Resultats({ resultats }: { resultats: DonneesResultats }) {
  const validees = resultats.ues.filter((ue) => ue.validee).length;
  return (
    <div className="flex flex-col gap-6">
      {resultats.rattrapage && <AlerteRattrapage resultats={resultats} />}

      <div className="grid gap-4 sm:grid-cols-3">
        <CarteChiffre libelle="Moyenne du semestre" valeur={resultats.moyenne === null ? "—" : `${formaterNote(resultats.moyenne)} / 20`} />
        <CarteChiffre libelle="Crédits acquis" valeur={`${resultats.credits.acquis} / ${resultats.credits.total}`} />
        <CarteChiffre libelle="UE validées" valeur={`${validees} / ${resultats.ues.length}`} />
      </div>

      {resultats.moyenne === null && resultats.ues.length > 0 && (
        <p className="text-body-sm text-text-muted">
          La moyenne du semestre n'est pas encore disponible : certaines UE n'ont pas toutes leurs notes publiées.
        </p>
      )}

      {resultats.decision && (
        <p className="flex items-center gap-2 text-body text-ink">
          Décision : <BadgeStatut statut={DECISION[resultats.decision]} />
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {resultats.ues.map((ue) => (
          <Card key={ue.code} className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-h3">
                  UE {ue.code} · {formaterCredits(ue.credits)}
                </h3>
                <p className="text-caption text-text-muted">validée à {formaterSeuil(ue.valide_a)}</p>
              </div>
              {ue.complete === false ? (
                <Badge>Notes incomplètes</Badge>
              ) : (
                <Badge variant={ue.validee ? "succes" : "danger"}>
                  {ue.validee ? "Validée" : "Non validée"} · {formaterNote(ue.moyenne)}
                </Badge>
              )}
            </div>
            <ul className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
              {ue.ecs.map((ec) => (
                <li key={ec.code} className="flex items-start justify-between gap-3 text-body-sm">
                  <span className="text-text">
                    {ec.intitule}
                    {ec.compense && <span className="text-text-muted"> · compensé</span>}
                    {ec.rattrapage && <span className="font-semibold text-warning"> · rattrapage</span>}
                  </span>
                  <span className="font-semibold text-ink tabular-nums">{formaterNote(ec.moyenne)}</span>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}

function AlerteRattrapage({ resultats }: { resultats: DonneesResultats }) {
  const r = resultats.rattrapage!;
  const ecs = resultats.ues.flatMap((ue) => ue.ecs.filter((ec) => r.ecs.includes(ec.code)).map((ec) => ({ ...ec, ue: ue.code })));
  // Liste dans une alerte : 3 éléments au plus (design system).
  const affiches = ecs.slice(0, 3);
  return (
    <div className="flex items-start gap-3 rounded-md bg-warning-bg p-4 text-body-sm text-warning" role="status">
      <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div>
        <p className="font-semibold">
          Rattrapage{r.debut && r.fin ? ` du ${formaterDate(r.debut)} au ${formaterDate(r.fin)}` : ""} · {r.ecs.length} EC à repasser
        </p>
        <ul className="mt-1 list-disc pl-5">
          {affiches.map((ec) => (
            <li key={ec.code}>
              {ec.intitule} (UE {ec.ue}) · {formaterNote(ec.moyenne)}
              {ec.note_minimale != null && `, minimum ${formaterSeuil(ec.note_minimale)}`}
            </li>
          ))}
        </ul>
        {ecs.length > 3 && <p>et {ecs.length - 3} autres.</p>}
      </div>
    </div>
  );
}
