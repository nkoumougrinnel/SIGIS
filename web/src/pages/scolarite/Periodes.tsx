import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Chargement, EnTetePage, ErreurChargement, EtatVide, tableau } from "@/components/commun";
import { ChampListe, ChampTexte } from "@/components/formulaire";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { appelerApi, ErreurApi } from "@/lib/api";
import { formaterDateHeure } from "@/lib/format";
import { TYPE_PERIODE } from "@/lib/libelles";
import { useAnneeActive, usePeriodes } from "@/lib/requetes";
import type { Periode, TypePeriode } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Valeur d'un champ datetime-local (heure de Yaoundé) depuis une date ISO, et retour. */
function versChamp(iso: string): string {
  const d = new Date(iso);
  const local = new Date(d.getTime() + 60 * 60 * 1000); // UTC+1, Africa/Douala, sans heure d'été
  return local.toISOString().slice(0, 16);
}
const depuisChamp = (valeur: string) => (valeur ? `${valeur}:00+01:00` : "");

/** F18 · Ouverture et fermeture des périodes de l'année active. */
export function Periodes() {
  const periodes = usePeriodes();
  const annee = useAnneeActive();
  const [edition, setEdition] = useState<Periode | "nouvelle" | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Périodes"
        description={`Admission, inscriptions, saisie des notes et rattrapage${annee.data ? ` · année ${annee.data.libelle}` : ""}. Hors période ouverte, le serveur refuse l'action.`}
        action={
          <Button onClick={() => setEdition("nouvelle")} disabled={annee.data === null}>
            Créer une période
          </Button>
        }
      />
      {annee.data === null && <Alert variant="attente">Aucune année active : l'administrateur doit d'abord activer l'année.</Alert>}

      <Card className="overflow-hidden p-0">
        {periodes.isError ? (
          <ErreurChargement erreur={periodes.error} onReessayer={() => periodes.refetch()} />
        ) : periodes.isPending ? (
          <Chargement texte="Chargement des périodes…" />
        ) : periodes.data.length === 0 ? (
          <EtatVide icone={CalendarDays} action={<Button variant="outline" onClick={() => setEdition("nouvelle")}>Créer une période</Button>}>
            Aucune période pour l'année active. Créez la période d'admission ou d'inscription pour commencer.
          </EtatVide>
        ) : (
          <div className="overflow-x-auto">
            <table className={cn(tableau.table, "min-w-[720px]")}>
              <thead className={tableau.thead}>
                <tr className="border-b border-border">
                  <th scope="col" className={tableau.th}>Période</th>
                  <th scope="col" className={tableau.th}>Début</th>
                  <th scope="col" className={tableau.th}>Fin</th>
                  <th scope="col" className={tableau.th}>État</th>
                  <th scope="col" className={tableau.th}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {periodes.data.map((p) => (
                  <LignePeriode key={p.id} periode={p} onModifier={() => setEdition(p)} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {edition && <FenetrePeriode periode={edition === "nouvelle" ? null : edition} onFermer={() => setEdition(null)} />}
    </div>
  );
}

function LignePeriode({ periode, onModifier }: { periode: Periode; onModifier: () => void }) {
  const clientRequetes = useQueryClient();
  const basculer = useMutation({
    mutationFn: () => appelerApi<Periode>(`/periodes/${periode.id}/`, { methode: "PATCH", corps: { ouverte: !periode.ouverte } }),
    onSuccess: () => clientRequetes.invalidateQueries({ queryKey: ["periodes"] }),
  });
  const libelle = `${TYPE_PERIODE[periode.type]}${periode.semestre ? ` · semestre ${periode.semestre}` : ""}`;
  return (
    <>
      <tr className={tableau.ligne}>
        <th scope="row" className="px-4 py-2 text-left font-semibold text-ink">{libelle}</th>
        <td className={tableau.td}>{formaterDateHeure(periode.debut)}</td>
        <td className={tableau.td}>{formaterDateHeure(periode.fin)}</td>
        <td className={tableau.td}>
          <label className="flex cursor-pointer items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={periode.ouverte}
              aria-label={`${periode.ouverte ? "Fermer" : "Ouvrir"} la période ${libelle}`}
              disabled={basculer.isPending}
              onClick={() => basculer.mutate()}
              className={cn(
                "relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                periode.ouverte ? "bg-action" : "bg-border",
              )}
            >
              <span className={cn("absolute top-0.5 left-0.5 size-5 rounded-full bg-surface shadow-sm transition-transform", periode.ouverte && "translate-x-5")} />
            </button>
            <Badge variant={periode.ouverte ? "succes" : "neutre"}>{periode.ouverte ? "Ouverte" : "Fermée"}</Badge>
          </label>
        </td>
        <td className="px-4 py-2 text-right">
          <Button variant="link" size="inline" onClick={onModifier}>
            Modifier les dates
          </Button>
        </td>
      </tr>
      {basculer.error && (
        <tr>
          <td colSpan={5} className="px-4 pb-3">
            <Alert variant="danger">{basculer.error.message}</Alert>
          </td>
        </tr>
      )}
    </>
  );
}

const TYPES = (Object.keys(TYPE_PERIODE) as TypePeriode[]).map((t) => ({ valeur: t, libelle: TYPE_PERIODE[t] }));

function FenetrePeriode({ periode, onFermer }: { periode: Periode | null; onFermer: () => void }) {
  const clientRequetes = useQueryClient();
  const [valeurs, setValeurs] = useState({
    type: periode?.type ?? ("SAISIE" as TypePeriode),
    semestre: periode?.semestre ? String(periode.semestre) : "1",
    debut: periode ? versChamp(periode.debut) : "",
    fin: periode ? versChamp(periode.fin) : "",
  });
  const enregistrer = useMutation({
    mutationFn: () => {
      const dates = { debut: depuisChamp(valeurs.debut), fin: depuisChamp(valeurs.fin) };
      return periode
        ? appelerApi<Periode>(`/periodes/${periode.id}/`, { methode: "PATCH", corps: dates })
        : appelerApi<Periode>("/periodes/", { methode: "POST", corps: { ...dates, type: valeurs.type, semestre: valeurs.type === "ADMISSION" ? null : Number(valeurs.semestre) } });
    },
    onSuccess: () => {
      clientRequetes.invalidateQueries({ queryKey: ["periodes"] });
      onFermer();
    },
  });
  const erreurs = enregistrer.error instanceof ErreurApi ? enregistrer.error.erreurs : {};

  function soumettre(e: FormEvent) {
    e.preventDefault();
    enregistrer.mutate();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFermer()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{periode ? `Modifier : ${TYPE_PERIODE[periode.type]}${periode.semestre ? ` · semestre ${periode.semestre}` : ""}` : "Créer une période"}</DialogTitle>
          <DialogDescription>Heures de Yaoundé. Ouvrez ou fermez ensuite la période depuis la liste.</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={soumettre} noValidate>
          {enregistrer.error && !(enregistrer.error instanceof ErreurApi && enregistrer.error.statut === 400) && <Alert variant="danger">{enregistrer.error.message}</Alert>}
          {!periode && (
            <div className="grid gap-4 sm:grid-cols-2">
              <ChampListe libelle="Type" value={valeurs.type} onChange={(e) => setValeurs({ ...valeurs, type: e.target.value as TypePeriode })} options={TYPES} erreurs={erreurs.type} />
              <ChampListe
                libelle="Semestre"
                disabled={valeurs.type === "ADMISSION"}
                value={valeurs.semestre}
                onChange={(e) => setValeurs({ ...valeurs, semestre: e.target.value })}
                options={[1, 2, 3, 4, 5, 6].map((s) => ({ valeur: String(s), libelle: `Semestre ${s}` }))}
                erreurs={erreurs.semestre}
              />
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <ChampTexte libelle="Début" type="datetime-local" value={valeurs.debut} onChange={(e) => setValeurs({ ...valeurs, debut: e.target.value })} erreurs={erreurs.debut} />
            <ChampTexte libelle="Fin" type="datetime-local" value={valeurs.fin} onChange={(e) => setValeurs({ ...valeurs, fin: e.target.value })} erreurs={erreurs.fin} />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">Annuler</Button>
            </DialogClose>
            <Button type="submit" disabled={enregistrer.isPending || !valeurs.debut || !valeurs.fin}>
              {enregistrer.isPending ? "Enregistrement…" : periode ? "Enregistrer les dates" : "Créer la période"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
