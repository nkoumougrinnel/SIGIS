import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Chargement, EnTetePage, ErreurChargement, EtatVide, FenetreConfirmation } from "@/components/commun";
import { ChampTexte } from "@/components/formulaire";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { appelerApi, ErreurApi } from "@/lib/api";
import { copier } from "@/lib/copier";
import { formaterDateHeure } from "@/lib/format";
import type { CodeVague } from "@/lib/types";

const versChamp = (iso: string) => new Date(new Date(iso).getTime() + 60 * 60 * 1000).toISOString().slice(0, 16); // heure de Yaoundé (UTC+1)
const depuisChamp = (valeur: string) => (valeur ? `${valeur}:00+01:00` : "");

/** F19 · Code d'accès de la vague d'admission (RG-ADM-07). */
export function CodeAcces() {
  const clientRequetes = useQueryClient();
  const code = useQuery({ queryKey: ["admission", "code"], queryFn: () => appelerApi<CodeVague>("/admission/vague/code/"), retry: false });
  const [confirmation, setConfirmation] = useState(false);
  const [dates, setDates] = useState(false);
  const [copie, setCopie] = useState(false);

  const mettreAJour = (donnees: CodeVague) => {
    clientRequetes.setQueryData(["admission", "code"], donnees);
    clientRequetes.invalidateQueries({ queryKey: ["admission", "vague"] });
  };
  const regenerer = useMutation({
    mutationFn: () => appelerApi<CodeVague>("/admission/vague/code/regenerer/", { methode: "POST" }),
    onSuccess: (d) => {
      mettreAJour(d);
      setConfirmation(false);
      setCopie(false);
    },
  });
  const activer = useMutation({
    mutationFn: (active: boolean) => appelerApi<CodeVague>("/admission/vague/code/", { methode: "PATCH", corps: { active } }),
    onSuccess: mettreAJour,
  });

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Code d'accès"
        description="Un code commun à tous les admis, remis en personne. Sans code valide pendant la période d'admission, aucun compte candidat ne peut être créé."
      />

      {code.isPending && <Chargement texte="Chargement du code…" />}
      {code.isError &&
        (code.error instanceof ErreurApi && code.error.statut === 404 ? (
          <Card>
            <EtatVide icone={KeyRound}>Aucune vague d'admission en cours. Elle se prépare avec l'année académique suivante.</EtatVide>
          </Card>
        ) : (
          <ErreurChargement erreur={code.error} onReessayer={() => code.refetch()} />
        ))}

      {code.data && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
          <Card className="p-6">
            <div className="flex items-start justify-between gap-3">
              <CardTitle>Admission ITT1 · {code.data.annee_libelle}</CardTitle>
              {!code.data.active ? <Badge variant="danger">Désactivé</Badge> : code.data.ouverte ? <Badge variant="succes">Valable</Badge> : <Badge>Hors période</Badge>}
            </div>
            <div className="mt-4 flex gap-2">
              <output className="flex h-16 flex-1 items-center rounded-sm bg-neutral-bg px-4 font-display text-h2 tracking-widest text-ink tabular-nums" aria-label="Code d'accès">
                {code.data.code}
              </output>
              <Button
                variant="outline"
                className="h-16"
                onClick={async () => {
                  await copier(code.data.code);
                  setCopie(true);
                }}
              >
                {copie ? "Copié" : "Copier"}
              </Button>
            </div>
            <p className="mt-3 text-body-sm text-text-muted">
              Valable du {formaterDateHeure(code.data.debut)} au {formaterDateHeure(code.data.fin)}.
            </p>
            {regenerer.error && <Alert variant="danger" className="mt-4">{regenerer.error.message}</Alert>}
            {activer.error && <Alert variant="danger" className="mt-4">{activer.error.message}</Alert>}
            <div className="mt-6 flex flex-wrap gap-3">
              <Button onClick={() => setConfirmation(true)}>Désactiver et régénérer</Button>
              <Button variant="outline" onClick={() => setDates(true)}>
                Modifier la période de validité
              </Button>
              {code.data.active ? (
                <Button variant="ghost" disabled={activer.isPending} onClick={() => activer.mutate(false)}>
                  Désactiver sans remplacer
                </Button>
              ) : (
                <Button variant="ghost" disabled={activer.isPending} onClick={() => activer.mutate(true)}>
                  Réactiver ce code
                </Button>
              )}
            </div>
          </Card>

          <Card className="p-6">
            <CardTitle>Comment l'utiliser</CardTitle>
            <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-body-sm text-text">
              <li>Remettez le code en personne aux admis au concours ; il n'est jamais affiché sur une page publique.</li>
              <li>Le candidat le saisit en créant son compte. Un code faux, désactivé ou hors période reçoit le même refus, sans plus de détail.</li>
              <li>En cas de fuite, désactivez le code et générez-en un nouveau : l'ancien cesse aussitôt de fonctionner. Les comptes déjà créés ne sont pas touchés.</li>
            </ul>
          </Card>
        </div>
      )}

      <FenetreConfirmation
        ouverte={confirmation}
        onFermer={() => {
          regenerer.reset();
          setConfirmation(false);
        }}
        titre="Désactiver et régénérer le code"
        description={`Le code ${code.data?.code ?? ""} ne fonctionnera plus. Un nouveau code sera créé, à remettre aux admis qui n'ont pas encore créé leur compte.`}
        libelleAction="Désactiver et régénérer"
        libelleEnCours="Génération…"
        danger
        enCours={regenerer.isPending}
        erreur={regenerer.error}
        onConfirmer={() => regenerer.mutate()}
      />
      {dates && code.data && <FenetreDates code={code.data} onFermer={() => setDates(false)} onEnregistre={mettreAJour} />}
    </div>
  );
}

function FenetreDates({ code, onFermer, onEnregistre }: { code: CodeVague; onFermer: () => void; onEnregistre: (c: CodeVague) => void }) {
  const [valeurs, setValeurs] = useState({ debut: versChamp(code.debut), fin: versChamp(code.fin) });
  const enregistrer = useMutation({
    mutationFn: () => appelerApi<CodeVague>("/admission/vague/code/", { methode: "PATCH", corps: { debut: depuisChamp(valeurs.debut), fin: depuisChamp(valeurs.fin) } }),
    onSuccess: (c) => {
      onEnregistre(c);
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
          <DialogTitle>Période de validité du code</DialogTitle>
          <DialogDescription>Heures de Yaoundé. Hors de cette période, aucun compte candidat ne peut être créé.</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={soumettre} noValidate>
          {enregistrer.error && !(enregistrer.error instanceof ErreurApi && enregistrer.error.statut === 400) && <Alert variant="danger">{enregistrer.error.message}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <ChampTexte libelle="Début" type="datetime-local" value={valeurs.debut} onChange={(e) => setValeurs({ ...valeurs, debut: e.target.value })} erreurs={erreurs.debut} />
            <ChampTexte libelle="Fin" type="datetime-local" value={valeurs.fin} onChange={(e) => setValeurs({ ...valeurs, fin: e.target.value })} erreurs={erreurs.fin} />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">Annuler</Button>
            </DialogClose>
            <Button type="submit" disabled={enregistrer.isPending || !valeurs.debut || !valeurs.fin}>
              {enregistrer.isPending ? "Enregistrement…" : "Enregistrer la période"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
