import { useQuery } from "@tanstack/react-query";
import { CalendarDays, CircleCheck, ListChecks } from "lucide-react";
import { Link } from "react-router";
import { BadgeStatut, Chargement, EnTetePage, ErreurChargement, EtatVide } from "@/components/commun";
import { Card, CardTitle, CarteChiffre } from "@/components/ui/card";
import { appelerApi } from "@/lib/api";
import { formaterDate, formaterNote } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { TableauDeBord as Donnees } from "@/lib/types";

const PHRASES: Record<string, string> = {
  ADMIN: "Voici ce qui demande votre attention.",
  SCOLARITE: "Voici ce qui demande votre attention.",
  ENSEIGNANT: "Voici vos échéances et ce qui reste à faire.",
  ETUDIANT: "Voici vos résultats et vos prochaines échéances.",
  CANDIDAT: "Voici où en est votre dossier d'admission.",
};

/** F15 · Tableau de bord par rôle (maquettes Admin-tableau, Enseignant-tableau). */
export function TableauDeBord() {
  const { utilisateur } = useSession();
  const tableau = useQuery({ queryKey: ["tableau-de-bord"], queryFn: () => appelerApi<Donnees>("/tableau-de-bord/") });

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Tableau de bord"
        description={`Bonjour ${utilisateur?.nom_court ?? ""}. ${PHRASES[utilisateur?.role ?? ""] ?? ""}`}
      />

      {tableau.isPending && <Chargement texte="Chargement du tableau de bord…" />}
      {tableau.isError && <ErreurChargement erreur={tableau.error} onReessayer={() => tableau.refetch()} />}

      {tableau.data && (
        <>
          {tableau.data.indicateurs.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {tableau.data.indicateurs.map((indicateur) => (
                <CarteChiffre key={indicateur.libelle} libelle={indicateur.libelle} valeur={afficherValeur(indicateur.valeur)} />
              ))}
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
            <Card className="p-6">
              <CardTitle>À faire</CardTitle>
              {tableau.data.taches.length === 0 ? (
                <EtatVide icone={CircleCheck}>Rien ne demande votre attention pour l'instant.</EtatVide>
              ) : (
                <ul className="mt-4 border-t border-border">
                  {tableau.data.taches.map((tache) => (
                    <li key={tache.titre + tache.detail} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 last:border-0">
                      <div className="min-w-0">
                        <p className="text-label text-ink">{tache.titre}</p>
                        <p className="text-body-sm text-text-muted">{tache.detail}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <BadgeStatut statut={tache.statut} />
                        <Link to={tache.lien.chemin} className="text-label text-action underline underline-offset-4 hover:text-action-hover">
                          {tache.lien.libelle} ›
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="p-6">
              <CardTitle>Calendrier</CardTitle>
              {tableau.data.calendrier.length === 0 ? (
                <EtatVide icone={CalendarDays}>Aucune échéance à venir.</EtatVide>
              ) : (
                <ul className="mt-4 border-t border-border">
                  {tableau.data.calendrier.map((evenement) => (
                    <li key={evenement.libelle} className="border-b border-border py-3 last:border-0">
                      <p className="text-body-sm text-ink">{evenement.libelle}</p>
                      <p className="text-caption text-text-muted">{dates(evenement.debut, evenement.fin)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}

      {tableau.data && tableau.data.indicateurs.length === 0 && tableau.data.taches.length === 0 && tableau.data.calendrier.length === 0 && (
        <EtatVide icone={ListChecks}>Votre tableau de bord est vide pour l'instant.</EtatVide>
      )}
    </div>
  );
}

/** Valeur d'indicateur telle que renvoyée par le serveur, mise en forme seulement (dates, notes, absence). */
function afficherValeur(valeur: string | number | null): string | number {
  if (valeur === null) return "—";
  if (typeof valeur === "number") return Number.isInteger(valeur) ? valeur : formaterNote(valeur);
  if (/^\d{4}-\d{2}-\d{2}$/.test(valeur)) return formaterDate(valeur);
  return valeur;
}

function dates(debut: string | null, fin: string | null) {
  if (debut && fin) return `Du ${formaterDate(debut)} au ${formaterDate(fin)}`;
  if (fin) return `Jusqu'au ${formaterDate(fin)}`;
  return formaterDate(debut);
}
