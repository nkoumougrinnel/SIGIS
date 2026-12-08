import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SquareCheckBig } from "lucide-react";
import { useState, type FormEvent } from "react";
import { BadgeStatut, Chargement, EnTetePage, ErreurChargement, EtatVide, FenetreConfirmation, Pagination, tableau } from "@/components/commun";
import { ChampListe, ChampTexte } from "@/components/formulaire";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { appelerApi, ErreurApi, type Page } from "@/lib/api";
import { formaterNiveau, pluriel } from "@/lib/format";
import { STATUT_INSCRIPTION } from "@/lib/libelles";
import { useAnneeActive, useSections } from "@/lib/requetes";
import type { CodeSpecialite, Inscription, Section, StatutInscription, TypeSection } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUTS = [
  { valeur: "", libelle: "Tous" },
  ...(["PROPOSEE", "CONFIRMEE", "VALIDEE"] as StatutInscription[]).map((s) => ({ valeur: s, libelle: STATUT_INSCRIPTION[s].libelle })),
];
const NIVEAUX = [1, 2, 3].map((n) => ({ valeur: String(n), libelle: `ITT${n}` }));
const SPECIALITES: CodeSpecialite[] = ["TC", "IR", "RC", "RT"];

/** F04, F09 · Inscriptions de l'année : placement (spécialité, classe, groupe de TP) et validation. */
export function Inscriptions() {
  const clientRequetes = useQueryClient();
  const [statut, setStatut] = useState<string>("");
  const [niveau, setNiveau] = useState(1);
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState<Set<number>>(new Set());
  const [placement, setPlacement] = useState<Inscription[] | null>(null);
  const [validation, setValidation] = useState<Inscription[] | null>(null);

  const annee = useAnneeActive();
  const parametres = new URLSearchParams({ niveau: String(niveau), page: String(page) });
  if (statut) parametres.set("statut", statut);
  // Le backend ne filtre pas l'année par défaut : on s'en tient à l'année active.
  if (annee.data) parametres.set("annee", String(annee.data.id));
  const liste = useQuery({
    queryKey: ["inscriptions", "liste", statut, niveau, page, annee.data?.id],
    enabled: !annee.isPending,
    queryFn: () => appelerApi<Page<Inscription>>(`/inscriptions/?${parametres}`),
    placeholderData: keepPreviousData,
  });

  const lignes = liste.data?.results ?? [];
  const choisies = lignes.filter((i) => selection.has(i.id));
  const aValider = choisies.filter((i) => i.statut === "CONFIRMEE");

  function changerFiltre(f: () => void) {
    f();
    setPage(1);
    setSelection(new Set());
  }

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Inscriptions"
        description="L'étudiant confirme son inscription, la scolarité la place dans une classe et un groupe de TP, puis la valide."
        action={
          <Button disabled={aValider.length === 0} onClick={() => setValidation(aValider)}>
            {aValider.length ? `Valider ${pluriel(aValider.length, "inscription")}` : "Valider la sélection"}
          </Button>
        }
      />

      <div className="flex flex-wrap items-end gap-4">
        <ChampListe libelle="Niveau" className="w-40" value={String(niveau)} onChange={(e) => changerFiltre(() => setNiveau(Number(e.target.value)))} options={NIVEAUX} />
        <ChampListe libelle="Statut" className="w-48" value={statut} onChange={(e) => changerFiltre(() => setStatut(e.target.value))} options={STATUTS} />
        <Button variant="outline" disabled={choisies.length === 0} onClick={() => setPlacement(choisies)}>
          Placer la sélection{choisies.length ? ` (${choisies.length})` : ""}
        </Button>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
        <Card className="overflow-hidden p-0">
          {liste.isError ? (
            <ErreurChargement erreur={liste.error} onReessayer={() => liste.refetch()} />
          ) : liste.isPending ? (
            <Chargement texte="Chargement des inscriptions…" />
          ) : liste.data.count === 0 ? (
            <EtatVide icone={SquareCheckBig}>Aucune inscription {statut ? `« ${STATUT_INSCRIPTION[statut as StatutInscription].libelle.toLowerCase()} » ` : ""}en ITT{niveau}.</EtatVide>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className={cn(tableau.table, "min-w-[720px]")}>
                  <thead className={tableau.thead}>
                    <tr className="border-b border-border">
                      <th scope="col" className="w-10 px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label="Tout sélectionner"
                          className="size-4 accent-current"
                          checked={lignes.length > 0 && lignes.every((i) => selection.has(i.id))}
                          onChange={(e) => setSelection(e.target.checked ? new Set(lignes.map((i) => i.id)) : new Set())}
                        />
                      </th>
                      <th scope="col" className={tableau.th}>Matricule</th>
                      <th scope="col" className={tableau.th}>Noms et prénoms</th>
                      <th scope="col" className={tableau.th}>Spécialité</th>
                      <th scope="col" className={tableau.th}>Classe</th>
                      <th scope="col" className={tableau.th}>Groupe de TP</th>
                      <th scope="col" className={tableau.th}>Statut</th>
                      <th scope="col" className={tableau.th}><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lignes.map((i) => (
                      <tr key={i.id} className={cn(tableau.ligne, selection.has(i.id) && "bg-action-subtle")}>
                        <td className="px-4 py-2">
                          <input
                            type="checkbox"
                            aria-label={`Sélectionner ${i.nom_complet}`}
                            className="size-4 accent-current"
                            checked={selection.has(i.id)}
                            onChange={(e) => {
                              const suivante = new Set(selection);
                              if (e.target.checked) suivante.add(i.id);
                              else suivante.delete(i.id);
                              setSelection(suivante);
                            }}
                          />
                        </td>
                        <td className={cn(tableau.td, "tabular-nums")}>{i.matricule}</td>
                        <th scope="row" className="px-4 py-2 text-left font-semibold text-ink">
                          {i.nom_complet}
                        </th>
                        <td className={tableau.td}>{i.specialite ?? "—"}</td>
                        <td className={tableau.td}>{i.classe ?? <span className="text-text-muted">Non placé</span>}</td>
                        <td className={tableau.td}>{i.groupe_tp ?? <span className="text-text-muted">Non placé</span>}</td>
                        <td className={tableau.td}>
                          <BadgeStatut statut={STATUT_INSCRIPTION[i.statut]} />
                        </td>
                        <td className="px-4 py-2 text-right whitespace-nowrap">
                          <Button variant="link" size="inline" onClick={() => setPlacement([i])}>
                            Placer
                          </Button>
                          {i.statut === "CONFIRMEE" && (
                            <>
                              <span className="mx-2 text-text-muted" aria-hidden>·</span>
                              <Button variant="link" size="inline" onClick={() => setValidation([i])}>
                                Valider
                              </Button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={page} total={liste.data.count} onPage={(p) => changerFiltre(() => setPage(p))} unite={["inscription", "inscriptions"]} />
            </>
          )}
        </Card>

        <CarteSections niveau={niveau} />
      </div>

      {placement && (
        <FenetrePlacement
          inscriptions={placement}
          niveau={niveau}
          onFermer={() => setPlacement(null)}
          onFait={() => {
            setPlacement(null);
            setSelection(new Set());
            clientRequetes.invalidateQueries({ queryKey: ["inscriptions"] });
          }}
        />
      )}
      <FenetreValidation
        inscriptions={validation}
        onFermer={() => setValidation(null)}
        onFait={() => {
          setValidation(null);
          setSelection(new Set());
          clientRequetes.invalidateQueries({ queryKey: ["inscriptions"] });
        }}
      />
    </div>
  );
}

/** Lance une action sur plusieurs inscriptions et rassemble les échecs (le serveur vérifie chaque cas). */
async function pourChacune(inscriptions: Inscription[], action: (i: Inscription) => Promise<unknown>) {
  const echecs: string[] = [];
  for (const i of inscriptions) {
    try {
      await action(i);
    } catch (e) {
      echecs.push(`${i.nom_complet} : ${e instanceof Error ? e.message : "erreur"}`);
    }
  }
  if (echecs.length) throw new Error(echecs.join(" "));
}

function FenetrePlacement({ inscriptions, niveau, onFermer, onFait }: { inscriptions: Inscription[]; niveau: number; onFermer: () => void; onFait: () => void }) {
  const premiere = inscriptions[0];
  const classes = useSections({ niveau, type: "CLASSE" });
  const groupes = useSections({ niveau, type: "GROUPE_TP" });
  const [valeurs, setValeurs] = useState({
    specialite: inscriptions.length === 1 ? (premiere.specialite ?? "") : "",
    classe: inscriptions.length === 1 ? String(premiere.classe_id ?? "") : "",
    groupe_tp: inscriptions.length === 1 ? String(premiere.groupe_tp_id ?? "") : "",
  });
  const placer = useMutation({
    mutationFn: () => {
      const corps: Record<string, unknown> = {};
      if (valeurs.specialite) corps.specialite = valeurs.specialite;
      if (valeurs.classe) corps.classe = Number(valeurs.classe);
      if (valeurs.groupe_tp) corps.groupe_tp = Number(valeurs.groupe_tp);
      return pourChacune(inscriptions, (i) => appelerApi(`/inscriptions/${i.id}/`, { methode: "PATCH", corps }));
    },
    onSuccess: onFait,
  });
  const erreurs = placer.error instanceof ErreurApi ? placer.error.erreurs : {};
  const options = (sections: Section[] | undefined) => [{ valeur: "", libelle: inscriptions.length > 1 ? "Ne pas changer" : "Choisir" }, ...(sections ?? []).map((s) => ({ valeur: String(s.id), libelle: s.libelle }))];

  function soumettre(e: FormEvent) {
    e.preventDefault();
    placer.mutate();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFermer()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{inscriptions.length > 1 ? `Placer ${inscriptions.length} étudiants` : `Placer ${premiere.nom_complet}`}</DialogTitle>
          <DialogDescription>Chaque année, un étudiant appartient à une classe et à un groupe de TP. Le changement reste dans l'historique (RG-INS-04).</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={soumettre} noValidate>
          {placer.error && !(placer.error instanceof ErreurApi && placer.error.statut === 400) && <Alert variant="danger">{placer.error.message}</Alert>}
          {niveau >= 2 && (
            <ChampListe
              libelle="Spécialité"
              aide="Attribuée par la scolarité à partir du semestre 4 (RG-INS-03)."
              value={valeurs.specialite}
              onChange={(e) => setValeurs({ ...valeurs, specialite: e.target.value })}
              options={[{ valeur: "", libelle: inscriptions.length > 1 ? "Ne pas changer" : "Choisir" }, ...SPECIALITES.map((s) => ({ valeur: s, libelle: s }))]}
              erreurs={erreurs.specialite}
            />
          )}
          <ChampListe libelle="Classe" value={valeurs.classe} onChange={(e) => setValeurs({ ...valeurs, classe: e.target.value })} options={options(classes.data)} erreurs={erreurs.classe} />
          <ChampListe libelle="Groupe de TP" value={valeurs.groupe_tp} onChange={(e) => setValeurs({ ...valeurs, groupe_tp: e.target.value })} options={options(groupes.data)} erreurs={erreurs.groupe_tp} />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">Annuler</Button>
            </DialogClose>
            <Button type="submit" disabled={placer.isPending || (!valeurs.classe && !valeurs.groupe_tp && !valeurs.specialite)}>
              {placer.isPending ? "Enregistrement…" : "Enregistrer le placement"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function FenetreValidation({ inscriptions, onFermer, onFait }: { inscriptions: Inscription[] | null; onFermer: () => void; onFait: () => void }) {
  const valider = useMutation({
    mutationFn: (liste: Inscription[]) => pourChacune(liste, (i) => appelerApi(`/inscriptions/${i.id}/valider/`, { methode: "POST" })),
    onSuccess: onFait,
  });
  const nombre = inscriptions?.length ?? 0;
  const nonPlaces = (inscriptions ?? []).filter((i) => !i.classe_id || !i.groupe_tp_id).length;
  return (
    <FenetreConfirmation
      ouverte={inscriptions !== null}
      onFermer={() => {
        valider.reset();
        onFermer();
      }}
      titre={nombre > 1 ? `Valider ${nombre} inscriptions` : `Valider l'inscription de ${inscriptions?.[0]?.nom_complet ?? ""}`}
      description="Une inscription validée ouvre droit à l'attestation de scolarité."
      libelleAction={nombre > 1 ? `Valider ${nombre} inscriptions` : "Valider l'inscription"}
      libelleEnCours="Validation…"
      enCours={valider.isPending}
      erreur={valider.error}
      onConfirmer={() => inscriptions && valider.mutate(inscriptions)}
    >
      {nonPlaces > 0 && <Alert variant="attente">{pluriel(nonPlaces, "étudiant n'est pas encore placé", "étudiants ne sont pas encore placés")} dans une classe et un groupe de TP.</Alert>}
    </FenetreConfirmation>
  );
}

const TYPES_SECTION: { valeur: TypeSection; libelle: string }[] = [
  { valeur: "CLASSE", libelle: "Classe" },
  { valeur: "GROUPE_TP", libelle: "Groupe de TP" },
];

/** F04 · Sections de l'année : classes et groupes de TP du niveau. */
function CarteSections({ niveau }: { niveau: number }) {
  const sections = useSections({ niveau });
  const [creation, setCreation] = useState(false);
  const classes = (sections.data ?? []).filter((s) => s.type === "CLASSE");
  const groupes = (sections.data ?? []).filter((s) => s.type === "GROUPE_TP");
  return (
    <Card className="p-6">
      <div className="flex items-center justify-between gap-3">
        <CardTitle>Sections {formaterNiveau(niveau)}</CardTitle>
        <Button variant="link" size="inline" onClick={() => setCreation(true)}>
          Créer une section
        </Button>
      </div>
      {sections.isPending && <Chargement texte="Chargement des sections…" />}
      {sections.isError && <ErreurChargement erreur={sections.error} />}
      {sections.data && (
        <dl className="mt-4 flex flex-col gap-3 text-body-sm">
          <div>
            <dt className="text-caption text-text-muted">Classes</dt>
            <dd className="mt-1 flex flex-wrap gap-2">{classes.length ? classes.map((s) => <Badge key={s.id} variant="selection">{s.nom}{s.specialite !== "TC" ? ` · ${s.specialite}` : ""}</Badge>) : "Aucune"}</dd>
          </div>
          <div>
            <dt className="text-caption text-text-muted">Groupes de TP</dt>
            <dd className="mt-1 flex flex-wrap gap-2">{groupes.length ? groupes.map((s) => <Badge key={s.id}>{s.nom}{s.specialite !== "TC" ? ` · ${s.specialite}` : ""}</Badge>) : "Aucun"}</dd>
          </div>
        </dl>
      )}
      {creation && <FenetreSection niveau={niveau} onFermer={() => setCreation(false)} />}
    </Card>
  );
}

function FenetreSection({ niveau, onFermer }: { niveau: number; onFermer: () => void }) {
  const clientRequetes = useQueryClient();
  const annee = useAnneeActive();
  const [valeurs, setValeurs] = useState({ type: "CLASSE" as TypeSection, nom: "", specialite: (niveau === 1 ? "TC" : "") as CodeSpecialite | "" });
  const creer = useMutation({
    mutationFn: () =>
      appelerApi<Section>("/sections/", { methode: "POST", corps: { annee: annee.data?.id, niveau, specialite: valeurs.specialite, type: valeurs.type, nom: valeurs.nom.trim() } }),
    onSuccess: () => {
      clientRequetes.invalidateQueries({ queryKey: ["sections"] });
      onFermer();
    },
  });
  const erreurs = creer.error instanceof ErreurApi ? creer.error.erreurs : {};
  return (
    <Dialog open onOpenChange={(o) => !o && onFermer()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Créer une section en {formaterNiveau(niveau)}</DialogTitle>
          <DialogDescription>{annee.data ? `Année ${annee.data.libelle}.` : "Aucune année active : activez d'abord une année."}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            creer.mutate();
          }}
          noValidate
        >
          {creer.error && !(creer.error instanceof ErreurApi && creer.error.statut === 400) && <Alert variant="danger">{creer.error.message}</Alert>}
          {Object.entries(erreurs)
            .filter(([cle]) => !["nom", "type", "specialite"].includes(cle))
            .map(([cle, m]) => (
              <Alert key={cle} variant="danger">{m.join(" ")}</Alert>
            ))}
          <ChampListe libelle="Type" value={valeurs.type} onChange={(e) => setValeurs({ ...valeurs, type: e.target.value as TypeSection })} options={TYPES_SECTION} erreurs={erreurs.type} />
          <ChampListe
            libelle="Spécialité"
            value={valeurs.specialite}
            onChange={(e) => setValeurs({ ...valeurs, specialite: e.target.value as CodeSpecialite })}
            options={[{ valeur: "", libelle: "Choisir" }, ...SPECIALITES.map((s) => ({ valeur: s, libelle: s }))]}
            erreurs={erreurs.specialite}
          />
          <ChampTexte libelle="Nom" placeholder={valeurs.type === "CLASSE" ? "A" : "G1"} value={valeurs.nom} onChange={(e) => setValeurs({ ...valeurs, nom: e.target.value })} erreurs={erreurs.nom} />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">Annuler</Button>
            </DialogClose>
            <Button type="submit" disabled={creer.isPending || !annee.data || !valeurs.nom.trim() || !valeurs.specialite}>
              {creer.isPending ? "Création…" : "Créer la section"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
