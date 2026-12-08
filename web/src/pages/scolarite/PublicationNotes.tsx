import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Chargement, EnTetePage, ErreurChargement, EtatVide, FenetreConfirmation, tableau } from "@/components/commun";
import { ChampListe } from "@/components/formulaire";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { appelerApi } from "@/lib/api";
import { formaterDateHeure, pluriel } from "@/lib/format";
import { TYPE_NOTE } from "@/lib/libelles";
import type { ComposanteAPublier } from "@/lib/types";
import { cn } from "@/lib/utils";

const NIVEAUX = [{ valeur: "", libelle: "Tous" }, ...[1, 2, 3].map((n) => ({ valeur: String(n), libelle: `ITT${n}` }))];

/**
 * F11 · Publication des notes soumises. Il n'existe pas de renvoi à l'enseignant :
 * Brouillon → Soumise → Publiée, puis correction avec motif (RG-NOT-04, RG-NOT-06).
 */
export function PublicationNotes() {
  const clientRequetes = useQueryClient();
  const [niveau, setNiveau] = useState("");
  const [publication, setPublication] = useState<ComposanteAPublier | null>(null);
  const [publiee, setPubliee] = useState<string | null>(null);

  const liste = useQuery({
    queryKey: ["notes", "a-publier", niveau],
    // Liste non paginée (backend lot 4).
    queryFn: () => appelerApi<ComposanteAPublier[]>(`/notes/a-publier/${niveau ? `?niveau=${niveau}` : ""}`),
  });

  const publier = useMutation({
    mutationFn: (c: ComposanteAPublier) => appelerApi<{ publiees: number }>("/notes/publier/", { methode: "POST", corps: { ec: c.ec.id, section: c.section.id, type: c.type } }),
    onSuccess: (r, c) => {
      setPubliee(`${pluriel(r.publiees, "note publiée", "notes publiées")} (${TYPE_NOTE[c.type]}) : ${c.ec.intitule} (${c.ec.code}), ${c.section.libelle}. Les étudiants les voient dès maintenant.`);
      setPublication(null);
      clientRequetes.invalidateQueries({ queryKey: ["notes"] });
      clientRequetes.invalidateQueries({ queryKey: ["tableau-de-bord"] });
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Notes"
        description={
          <>
            Composantes soumises par les enseignants, en attente de publication. Pour corriger une note déjà publiée, ouvrez le{" "}
            <Link to="/etudiants" className="text-action underline underline-offset-4 hover:text-action-hover">
              dossier de l'étudiant
            </Link>
            .
          </>
        }
      />

      {publiee && (
        <Alert variant="succes">
          <p>{publiee}</p>
        </Alert>
      )}

      <ChampListe libelle="Niveau" className="w-40" value={niveau} onChange={(e) => setNiveau(e.target.value)} options={NIVEAUX} />

      <Card className="overflow-hidden p-0">
        {liste.isError ? (
          <ErreurChargement erreur={liste.error} onReessayer={() => liste.refetch()} />
        ) : liste.isPending ? (
          <Chargement texte="Chargement des notes soumises…" />
        ) : liste.data.length === 0 ? (
          <EtatVide icone={CircleCheck}>Aucune note en attente de publication. Les composantes apparaissent ici quand un enseignant les soumet.</EtatVide>
        ) : (
          <>
            <p className="border-b border-border px-4 py-3 text-label text-ink">{pluriel(liste.data.length, "composante à publier", "composantes à publier")}</p>
            <div className="overflow-x-auto">
              <table className={cn(tableau.table, "min-w-[760px]")}>
                <thead className={tableau.thead}>
                  <tr className="border-b border-border">
                    <th scope="col" className={tableau.th}>EC</th>
                    <th scope="col" className={tableau.th}>Classe ou groupe</th>
                    <th scope="col" className={tableau.th}>Composante</th>
                    <th scope="col" className={tableau.th}>Enseignant</th>
                    <th scope="col" className={tableau.th}>Soumise le</th>
                    <th scope="col" className={tableau.th}>État</th>
                    <th scope="col" className={tableau.th}><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {liste.data.map((c) => (
                    <tr key={`${c.ec.id}-${c.section.id}-${c.type}`} className={tableau.ligne}>
                      <th scope="row" className="px-4 py-2 text-left font-semibold text-ink">
                        {c.ec.intitule}
                        <span className="block text-caption font-normal text-text-muted">EC {c.ec.code} · UE {c.ec.ue}</span>
                      </th>
                      <td className={tableau.td}>{c.section.libelle}</td>
                      <td className={tableau.td}>
                        {TYPE_NOTE[c.type]}
                      </td>
                      <td className={tableau.td}>{c.enseignant ?? "—"}</td>
                      <td className={tableau.td}>{c.soumise_le ? formaterDateHeure(c.soumise_le) : "—"}</td>
                      <td className={tableau.td}>
                        <Badge variant="attente">Soumise</Badge>
                      </td>
                      <td className="px-4 py-2 text-right">
                        <Button variant="link" size="inline" onClick={() => setPublication(c)}>
                          Publier
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>

      <FenetreConfirmation
        ouverte={publication !== null}
        onFermer={() => {
          publier.reset();
          setPublication(null);
        }}
        titre="Publier les notes"
        description={
          publication
            ? `Notes de ${TYPE_NOTE[publication.type]} de ${publication.ec.intitule} (${publication.ec.code}), ${publication.section.libelle}. Une fois publiées, les étudiants les voient ; une erreur ne se corrige plus qu'avec un motif, note par note.`
            : undefined
        }
        libelleAction="Publier les notes"
        libelleEnCours="Publication…"
        enCours={publier.isPending}
        erreur={publier.error}
        onConfirmer={() => publication && publier.mutate(publication)}
      />
    </div>
  );
}
