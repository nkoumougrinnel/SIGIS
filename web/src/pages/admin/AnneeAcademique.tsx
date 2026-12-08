import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import { useState, type FormEvent } from "react";
import { BadgeStatut, Chargement, EnTetePage, ErreurChargement, EtatVide, FenetreConfirmation, tableau } from "@/components/commun";
import { ChampTexte } from "@/components/formulaire";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { appelerApi, ErreurApi } from "@/lib/api";
import { formaterDate, formaterIntervalle, formaterMoisAnnee } from "@/lib/format";
import { STATUT_ANNEE, TYPE_PERIODE } from "@/lib/libelles";
import { useAnnees, usePeriodes } from "@/lib/requetes";
import type { Annee } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Libellé de l'année qui suit la plus récente : « 2027-2028 ». */
function anneeSuivante(annees: Annee[]): string | null {
  const fins = annees.map((a) => Number(a.libelle.split("-")[1])).filter(Number.isFinite);
  if (!fins.length) return null;
  const debut = Math.max(...fins);
  return `${debut}-${debut + 1}`;
}

/** F17 · Année académique (maquette Admin-annee). */
export function AnneeAcademique() {
  const annees = useAnnees();
  const [selection, setSelection] = useState<number | null>(null);
  const [creation, setCreation] = useState(false);
  const [activation, setActivation] = useState<Annee | null>(null);

  const liste = annees.data ?? [];
  const choisie = liste.find((a) => a.id === selection) ?? liste.find((a) => a.statut === "ACTIVE") ?? liste[0];
  const suivante = anneeSuivante(liste);

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Année académique"
        description="Les années et leurs périodes. Le reste du système s'y rattache."
        action={<Button onClick={() => setCreation(true)}>{suivante ? `Préparer l'année ${suivante}` : "Créer une année"}</Button>}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        <Card className="overflow-hidden p-0">
          {annees.isPending && <Chargement texte="Chargement des années…" />}
          {annees.isError && <ErreurChargement erreur={annees.error} onReessayer={() => annees.refetch()} />}
          {annees.data && liste.length === 0 && (
            <EtatVide icone={CalendarDays} action={<Button variant="outline" onClick={() => setCreation(true)}>Créer une année</Button>}>
              Aucune année académique. Créez la première pour y rattacher les périodes, sections et inscriptions.
            </EtatVide>
          )}
          {liste.length > 0 && (
            <div className="overflow-x-auto">
              <table className={cn(tableau.table, "min-w-[520px]")}>
                <thead className={tableau.thead}>
                  <tr className="border-b border-border">
                    <th scope="col" className={tableau.th}>Année</th>
                    <th scope="col" className={tableau.th}>Dates</th>
                    <th scope="col" className={tableau.th}>Statut</th>
                    <th scope="col" className={tableau.th}><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {liste.map((annee) => (
                    <tr key={annee.id} className={cn(tableau.ligne, choisie?.id === annee.id && "bg-action-subtle")}>
                      <th scope="row" className="px-4 py-2 font-semibold text-ink">{annee.libelle}</th>
                      <td className={tableau.td}>
                        {formaterMoisAnnee(annee.date_debut)} – {formaterMoisAnnee(annee.date_fin)}
                      </td>
                      <td className={tableau.td}>
                        <BadgeStatut statut={STATUT_ANNEE[annee.statut]} />
                      </td>
                      <td className={tableau.td}>
                        <div className="flex justify-end gap-4">
                          {annee.statut === "PREPARATION" && (
                            <Button variant="link" size="inline" onClick={() => setActivation(annee)}>
                              Activer
                            </Button>
                          )}
                          <Button variant="link" size="inline" onClick={() => setSelection(annee.id)} aria-label={`Voir l'année ${annee.libelle}`}>
                            Voir
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {choisie && <DetailAnnee annee={choisie} />}
      </div>

      <FenetreCreation ouverte={creation} libelleSuggere={suivante ?? ""} onFermer={() => setCreation(false)} />
      <FenetreActivation annee={activation} onFermer={() => setActivation(null)} />
    </div>
  );
}

function DetailAnnee({ annee }: { annee: Annee }) {
  // GET /periodes/ porte sur l'année active ; les autres années n'affichent que leurs dates.
  const periodes = usePeriodes();
  const active = annee.statut === "ACTIVE";
  return (
    <Card className="p-6">
      <div className="flex items-start justify-between gap-3">
        <CardTitle>{annee.libelle}</CardTitle>
        <BadgeStatut statut={STATUT_ANNEE[annee.statut]} />
      </div>
      <p className="mt-1 text-body-sm text-text-muted">{formaterIntervalle(annee.date_debut, annee.date_fin)}</p>

      {active && (
        <div className="mt-4 border-t border-border">
          {periodes.isPending && <Chargement texte="Chargement des périodes…" />}
          {periodes.isError && <ErreurChargement erreur={periodes.error} />}
          {periodes.data?.length === 0 && <p className="py-3 text-body-sm text-text-muted">Aucune période ouverte par la scolarité pour l'instant.</p>}
          {periodes.data?.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-0">
              <div>
                <p className="text-label text-ink">
                  {TYPE_PERIODE[p.type]}
                  {p.semestre ? ` · semestre ${p.semestre}` : ""}
                </p>
                <p className="text-body-sm text-text-muted">{formaterIntervalle(p.debut, p.fin)}</p>
              </div>
              <Badge variant={p.ouverte ? "succes" : "neutre"}>{p.ouverte ? "Ouverte" : "Fermée"}</Badge>
            </div>
          ))}
        </div>
      )}

      <p className="mt-4 text-body-sm text-text-muted">
        Une seule année active à la fois. Les périodes (admission, inscriptions, saisie des notes) sont ouvertes par la scolarité ; la clôture aussi.
      </p>
    </Card>
  );
}

function FenetreCreation({ ouverte, libelleSuggere, onFermer }: { ouverte: boolean; libelleSuggere: string; onFermer: () => void }) {
  const clientRequetes = useQueryClient();
  const [valeurs, setValeurs] = useState({ libelle: "", date_debut: "", date_fin: "" });
  const libelle = valeurs.libelle || libelleSuggere;

  const creer = useMutation({
    mutationFn: () => appelerApi<Annee>("/annees/", { methode: "POST", corps: { ...valeurs, libelle } }),
    onSuccess: () => {
      clientRequetes.invalidateQueries({ queryKey: ["annees"] });
      fermer();
    },
  });
  const erreurs = creer.error instanceof ErreurApi ? creer.error.erreurs : {};

  function fermer() {
    setValeurs({ libelle: "", date_debut: "", date_fin: "" });
    creer.reset();
    onFermer();
  }

  function soumettre(e: FormEvent) {
    e.preventDefault();
    creer.mutate();
  }

  return (
    <Dialog open={ouverte} onOpenChange={(o) => !o && fermer()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Préparer une année académique</DialogTitle>
          <DialogDescription>L'année est créée en préparation ; vous l'activerez quand la précédente sera clôturée.</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={soumettre} noValidate>
          {creer.error && !(creer.error instanceof ErreurApi && creer.error.statut === 400) && <Alert variant="danger">{creer.error.message}</Alert>}
          <ChampTexte libelle="Libellé" placeholder="2027-2028" value={libelle} onChange={(e) => setValeurs({ ...valeurs, libelle: e.target.value })} erreurs={erreurs.libelle} />
          <div className="grid gap-4 sm:grid-cols-2">
            <ChampTexte libelle="Date de début" type="date" value={valeurs.date_debut} onChange={(e) => setValeurs({ ...valeurs, date_debut: e.target.value })} erreurs={erreurs.date_debut} />
            <ChampTexte libelle="Date de fin" type="date" value={valeurs.date_fin} onChange={(e) => setValeurs({ ...valeurs, date_fin: e.target.value })} erreurs={erreurs.date_fin} />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">Annuler</Button>
            </DialogClose>
            <Button type="submit" disabled={creer.isPending || !libelle || !valeurs.date_debut || !valeurs.date_fin}>
              {creer.isPending ? "Création…" : "Créer l'année"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function FenetreActivation({ annee, onFermer }: { annee: Annee | null; onFermer: () => void }) {
  const clientRequetes = useQueryClient();
  const activer = useMutation({
    mutationFn: (cible: Annee) => appelerApi<Annee>(`/annees/${cible.id}/activer/`, { methode: "POST" }),
    onSuccess: () => {
      clientRequetes.invalidateQueries({ queryKey: ["annees"] });
      clientRequetes.invalidateQueries({ queryKey: ["periodes"] });
      fermer();
    },
  });
  function fermer() {
    activer.reset();
    onFermer();
  }
  return (
    <FenetreConfirmation
      ouverte={annee !== null}
      onFermer={fermer}
      titre={`Activer l'année ${annee?.libelle ?? ""}`}
      description={`Elle deviendra l'année de travail de tous les écrans, à partir du ${formaterDate(annee?.date_debut)}. Une seule année peut être active à la fois.`}
      libelleAction={`Activer l'année ${annee?.libelle ?? ""}`}
      libelleEnCours="Activation…"
      enCours={activer.isPending}
      erreur={activer.error}
      onConfirmer={() => annee && activer.mutate(annee)}
    />
  );
}
