import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import { Fragment, useState, type FormEvent } from "react";
import { Chargement, EnTetePage, ErreurChargement, EtatVide } from "@/components/commun";
import { ChampListe, ChampTexte } from "@/components/formulaire";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { appelerApi, ErreurApi } from "@/lib/api";
import { formaterCredits, formaterPonderation, formaterSeuil } from "@/lib/format";
import { CATEGORIE_UE } from "@/lib/libelles";
import { useParametres, useUes } from "@/lib/requetes";
import type { CategorieUE, CodeSpecialite, EC, TypeComposante, UE } from "@/lib/types";
import { cn } from "@/lib/utils";

type Programme = { semestre: number; specialite: CodeSpecialite };

/** Programmes du cycle ITT : tronc commun aux semestres 1 à 3, puis IR, RC, RT (référentiel, partie 4). */
const NIVEAUX: { niveau: number; programmes: Programme[] }[] = [
  { niveau: 1, programmes: [{ semestre: 1, specialite: "TC" }, { semestre: 2, specialite: "TC" }] },
  { niveau: 2, programmes: [{ semestre: 3, specialite: "TC" }, { semestre: 4, specialite: "IR" }, { semestre: 4, specialite: "RC" }, { semestre: 4, specialite: "RT" }] },
  {
    niveau: 3,
    programmes: [5, 6].flatMap((semestre) => (["IR", "RC", "RT"] as const).map((specialite) => ({ semestre, specialite }))),
  },
];

const libelleProgramme = (p: Programme) => `Semestre ${p.semestre}${p.specialite === "TC" ? (p.semestre === 3 ? " · tronc commun" : "") : ` · ${p.specialite}`}`;

/** Libellés des paramètres connus du backend (structure/models.py, PARAMETRES). */
const LIBELLES_PARAMETRES: Record<string, string> = {
  note_eliminatoire: "Note éliminatoire d'un EC",
  note_minimale_ec: "Note minimale par défaut d'un nouvel EC",
  credits_semestre: "Crédits par semestre",
  credits_annee: "Crédits par année (seuil « Admis »)",
  credits_passage: "Crédits minimum pour passer avec dette",
  pieces_formats: "Formats acceptés pour les pièces",
  pieces_taille_max_mo: "Taille maximale d'une pièce (Mo)",
  pieces_obligatoires: "Pièces obligatoires du dossier",
  matricule_lettre: "Lettre du matricule",
};

/** F03 · Structure pédagogique (maquette Admin-structure). */
export function Structure() {
  const [programme, setProgramme] = useState<Programme>({ semestre: 1, specialite: "TC" });
  const ues = useUes(programme.semestre, programme.specialite);
  const parametres = useParametres();
  const [fenetreUe, setFenetreUe] = useState<{ ue: UE | null } | null>(null);
  const [fenetreEc, setFenetreEc] = useState<{ ue: UE; ec: EC | null } | null>(null);
  const [fenetreParametres, setFenetreParametres] = useState(false);

  const niveau = Math.ceil(programme.semestre / 2);
  const totalCredits = (ues.data ?? []).reduce((n, ue) => n + ue.credits, 0);
  const creditsAttendus = parametres.data ? Number(parametres.data.credits_semestre) : null;

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Structure pédagogique"
        description="UE, EC, crédits, pondérations et notes minimales, par semestre et par spécialité."
        action={<Button onClick={() => setFenetreUe({ ue: null })}>Ajouter une UE</Button>}
      />

      <div className="grid gap-6 lg:grid-cols-[248px_minmax(0,1fr)] lg:items-start">
        <Card className="flex flex-col gap-1 p-3">
          <nav aria-label="Programmes">
            {NIVEAUX.map((n) => (
              <div key={n.niveau} className="mb-2">
                <p className="px-3 pt-2 pb-1 text-caption text-text-muted">ITT{n.niveau}{n.niveau === 1 ? " · tronc commun" : ""}</p>
                {n.programmes.map((p) => {
                  const actif = p.semestre === programme.semestre && p.specialite === programme.specialite;
                  return (
                    <button
                      key={`${p.semestre}${p.specialite}`}
                      type="button"
                      aria-current={actif ? "page" : undefined}
                      onClick={() => setProgramme(p)}
                      className={cn(
                        "flex min-h-10 w-full cursor-pointer items-center rounded-md px-3 text-left text-body-sm transition-colors",
                        actif ? "bg-action-subtle font-semibold text-action" : "text-ink hover:bg-neutral-bg",
                      )}
                    >
                      {libelleProgramme(p)}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
          <div className="border-t border-border px-3 pt-3 text-caption text-text-muted">
            {parametres.data ? (
              <p>
                Note éliminatoire d'un EC : {formaterSeuil(Number(parametres.data.note_eliminatoire))} / 20 (paramètre global). Note minimale par défaut d'un
                nouvel EC : {formaterSeuil(Number(parametres.data.note_minimale_ec))}.
              </p>
            ) : (
              parametres.isError && <p>Paramètres indisponibles : {parametres.error.message}</p>
            )}
            <Button variant="link" size="inline" className="mt-2" onClick={() => setFenetreParametres(true)} disabled={!parametres.data}>
              Modifier les paramètres
            </Button>
          </div>
        </Card>

        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <h2 className="text-h3">
              ITT{niveau} · Semestre {programme.semestre} · {programme.specialite === "TC" ? "tronc commun" : programme.specialite}
            </h2>
            {ues.data && ues.data.length > 0 && (
              <Badge variant={creditsAttendus === null || totalCredits === creditsAttendus ? "succes" : "attente"}>
                {creditsAttendus === null ? formaterCredits(totalCredits) : `${totalCredits} / ${creditsAttendus} crédits`}
              </Badge>
            )}
          </div>

          {ues.isPending && <Chargement texte="Chargement du programme…" />}
          {ues.isError && <ErreurChargement erreur={ues.error} onReessayer={() => ues.refetch()} />}
          {ues.data?.length === 0 && (
            <EtatVide icone={BookOpen} action={<Button variant="outline" onClick={() => setFenetreUe({ ue: null })}>Ajouter une UE</Button>}>
              Aucune UE pour ce semestre. Ajoutez la première UE du programme.
            </EtatVide>
          )}
          {ues.data && ues.data.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-body-sm">
                <thead className="sticky top-0 bg-bg">
                  <tr className="border-y border-border">
                    <th scope="col" className="px-4 py-3 font-semibold text-ink">UE · EC</th>
                    <th scope="col" className="px-4 py-3 font-semibold text-ink">Crédits · pondération</th>
                    <th scope="col" className="px-4 py-3 font-semibold text-ink">Note de validation</th>
                    <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {ues.data.map((ue) => (
                    <Fragment key={ue.id}>
                      <tr className="h-row border-b border-border bg-neutral-bg">
                        <th scope="row" className="px-4 py-2 text-left font-normal text-ink">
                          <span className="font-semibold">UE {ue.code}</span> · {CATEGORIE_UE[ue.categorie]}
                        </th>
                        <td className="px-4 py-2 font-semibold text-ink">{formaterCredits(ue.credits)}</td>
                        <td className="px-4 py-2 font-semibold text-ink">validée à {formaterSeuil(ue.valide_a)}</td>
                        <td className="px-4 py-2 text-right whitespace-nowrap">
                          <Button variant="link" size="inline" onClick={() => setFenetreUe({ ue })} aria-label={`Modifier l'UE ${ue.code}`}>
                            Modifier
                          </Button>
                          <span className="mx-1 text-text-muted" aria-hidden>·</span>
                          <Button variant="link" size="inline" onClick={() => setFenetreEc({ ue, ec: null })} aria-label={`Ajouter un EC à l'UE ${ue.code}`}>
                            + EC
                          </Button>
                        </td>
                      </tr>
                      {ue.ecs.map((ec) => (
                        <tr key={ec.id} className="h-row border-b border-border last:border-0">
                          <td className="py-2 pr-4 pl-8 text-text">
                            <span className="tabular-nums">{ec.code}</span> {ec.intitule}
                          </td>
                          <td className="px-4 py-2 text-text">{formaterPonderation(ec.composantes)}</td>
                          <td className="px-4 py-2 text-text">min. {formaterSeuil(ec.note_minimale)}</td>
                          <td className="px-4 py-2 text-right">
                            <Button variant="link" size="inline" onClick={() => setFenetreEc({ ue, ec })} aria-label={`Modifier l'EC ${ec.code}`}>
                              Modifier
                            </Button>
                          </td>
                        </tr>
                      ))}
                      {ue.ecs.length === 0 && (
                        <tr className="h-row border-b border-border">
                          <td colSpan={4} className="py-2 pl-8 text-text-muted">Aucun EC : ajoutez-en un avec « + EC ».</td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {fenetreUe && <FenetreUE ue={fenetreUe.ue} programme={programme} onFermer={() => setFenetreUe(null)} />}
      {fenetreEc && <FenetreEC ue={fenetreEc.ue} ec={fenetreEc.ec} onFermer={() => setFenetreEc(null)} />}
      {fenetreParametres && parametres.data && <FenetreParametres valeurs={parametres.data} onFermer={() => setFenetreParametres(false)} />}
    </div>
  );
}

const CATEGORIES = (Object.keys(CATEGORIE_UE) as CategorieUE[]).map((c) => ({ valeur: c, libelle: CATEGORIE_UE[c].replace(/^./, (l) => l.toUpperCase()) }));

function FenetreUE({ ue, programme, onFermer }: { ue: UE | null; programme: Programme; onFermer: () => void }) {
  const clientRequetes = useQueryClient();
  const [valeurs, setValeurs] = useState({
    code: ue?.code ?? "",
    categorie: ue?.categorie ?? ("FONDAMENTALE" as CategorieUE),
    credits: ue ? String(ue.credits) : "",
    valide_a: ue ? String(ue.valide_a) : "",
  });
  const enregistrer = useMutation({
    mutationFn: () => {
      const corps = { categorie: valeurs.categorie, credits: Number(valeurs.credits), valide_a: Number(valeurs.valide_a.replace(",", ".")) };
      return ue
        ? appelerApi<UE>(`/ues/${ue.id}/`, { methode: "PATCH", corps })
        : appelerApi<UE>("/ues/", { methode: "POST", corps: { ...corps, code: valeurs.code.trim().toUpperCase(), semestre: programme.semestre, specialite: programme.specialite } });
    },
    onSuccess: () => {
      clientRequetes.invalidateQueries({ queryKey: ["ues"] });
      onFermer();
    },
  });
  const erreurs = enregistrer.error instanceof ErreurApi ? enregistrer.error.erreurs : {};
  const autresErreurs = Object.entries(erreurs).filter(([cle]) => !["code", "categorie", "credits", "valide_a"].includes(cle));

  function soumettre(e: FormEvent) {
    e.preventDefault();
    enregistrer.mutate();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFermer()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{ue ? `Modifier l'UE ${ue.code}` : "Ajouter une UE"}</DialogTitle>
          <DialogDescription>
            ITT{Math.ceil(programme.semestre / 2)} · semestre {programme.semestre} · {programme.specialite === "TC" ? "tronc commun" : programme.specialite}. L'UE porte les crédits et sa
            note de validation.
          </DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={soumettre} noValidate>
          {enregistrer.error && !(enregistrer.error instanceof ErreurApi && enregistrer.error.statut === 400) && <Alert variant="danger">{enregistrer.error.message}</Alert>}
          {autresErreurs.map(([cle, messages]) => (
            <Alert key={cle} variant="danger">{messages.join(" ")}</Alert>
          ))}
          <div className="grid gap-4 sm:grid-cols-2">
            <ChampTexte libelle="Code" placeholder="IT16" disabled={ue !== null} value={valeurs.code} onChange={(e) => setValeurs({ ...valeurs, code: e.target.value })} erreurs={erreurs.code} />
            <ChampListe libelle="Catégorie" value={valeurs.categorie} onChange={(e) => setValeurs({ ...valeurs, categorie: e.target.value as CategorieUE })} options={CATEGORIES} erreurs={erreurs.categorie} />
            <ChampTexte libelle="Crédits" inputMode="numeric" value={valeurs.credits} onChange={(e) => setValeurs({ ...valeurs, credits: e.target.value })} erreurs={erreurs.credits} />
            <ChampTexte libelle="Validée à" aide="Note de validation de l'UE, sur 20." inputMode="decimal" value={valeurs.valide_a} onChange={(e) => setValeurs({ ...valeurs, valide_a: e.target.value })} erreurs={erreurs.valide_a} />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">Annuler</Button>
            </DialogClose>
            <Button type="submit" disabled={enregistrer.isPending || !valeurs.code || !valeurs.credits || !valeurs.valide_a}>
              {enregistrer.isPending ? "Enregistrement…" : ue ? "Enregistrer l'UE" : "Ajouter l'UE"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type Modele = "SANS_TP" | "AVEC_TP" | "NOTE";
const MODELES: { valeur: Modele; libelle: string; types: TypeComposante[] }[] = [
  { valeur: "SANS_TP", libelle: "CC et SN", types: ["CC", "SN"] },
  { valeur: "AVEC_TP", libelle: "CC, TP et SN", types: ["CC", "TP", "SN"] },
  { valeur: "NOTE", libelle: "Note unique", types: ["NOTE"] },
];

function modeleDe(ec: EC | null): Modele {
  if (!ec) return "SANS_TP";
  if (ec.composantes.some((c) => c.type === "NOTE")) return "NOTE";
  return ec.composantes.some((c) => c.type === "TP") ? "AVEC_TP" : "SANS_TP";
}

function FenetreEC({ ue, ec, onFermer }: { ue: UE; ec: EC | null; onFermer: () => void }) {
  const clientRequetes = useQueryClient();
  const [valeurs, setValeurs] = useState({ code: ec?.code ?? "", intitule: ec?.intitule ?? "", note_minimale: ec ? String(ec.note_minimale) : "" });
  const [modele, setModele] = useState<Modele>(modeleDe(ec));
  // Poids saisis par l'administrateur ; aucune valeur par défaut n'est imposée ici (paramètres, RG-NOT-02).
  const [poids, setPoids] = useState<Record<string, string>>(() => Object.fromEntries((ec?.composantes ?? []).map((c) => [c.type, String(c.poids)])));

  const types = MODELES.find((m) => m.valeur === modele)!.types;
  const composantes = types.map((type) => ({ type, poids: type === "NOTE" ? 100 : Number(poids[type] || 0) }));
  const total = composantes.reduce((n, c) => n + c.poids, 0);

  const enregistrer = useMutation({
    mutationFn: () => {
      const corps: Record<string, unknown> = { intitule: valeurs.intitule.trim(), composantes };
      if (valeurs.note_minimale.trim()) corps.note_minimale = Number(valeurs.note_minimale.replace(",", "."));
      return ec
        ? appelerApi<EC>(`/ecs/${ec.id}/`, { methode: "PATCH", corps })
        : appelerApi<EC>("/ecs/", { methode: "POST", corps: { ...corps, ue: ue.id, code: valeurs.code.trim().toUpperCase() } });
    },
    onSuccess: () => {
      clientRequetes.invalidateQueries({ queryKey: ["ues"] });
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
          <DialogTitle>{ec ? `Modifier l'EC ${ec.code}` : `Ajouter un EC à l'UE ${ue.code}`}</DialogTitle>
          <DialogDescription>L'EC porte ses composantes d'évaluation, leurs poids (total 100 %) et sa note minimale.</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={soumettre} noValidate>
          {enregistrer.error && !(enregistrer.error instanceof ErreurApi && enregistrer.error.statut === 400) && <Alert variant="danger">{enregistrer.error.message}</Alert>}
          <div className="grid gap-4 sm:grid-cols-[140px_minmax(0,1fr)]">
            <ChampTexte libelle="Code" placeholder="IT154" disabled={ec !== null} value={valeurs.code} onChange={(e) => setValeurs({ ...valeurs, code: e.target.value })} erreurs={erreurs.code} />
            <ChampTexte libelle="Intitulé" value={valeurs.intitule} onChange={(e) => setValeurs({ ...valeurs, intitule: e.target.value })} erreurs={erreurs.intitule} />
          </div>
          <ChampTexte
            libelle="Note minimale de l'EC"
            aide={ec ? "Sur 20." : "Sur 20. Laissez vide pour la valeur par défaut des paramètres."}
            inputMode="decimal"
            className="sm:max-w-60"
            value={valeurs.note_minimale}
            onChange={(e) => setValeurs({ ...valeurs, note_minimale: e.target.value })}
            erreurs={erreurs.note_minimale}
          />
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-label text-ink">Composantes et poids</legend>
            <div role="radiogroup" aria-label="Composantes" className="grid grid-cols-3 gap-1 rounded-md bg-neutral-bg p-1">
              {MODELES.map((m) => (
                <button
                  key={m.valeur}
                  type="button"
                  role="radio"
                  aria-checked={modele === m.valeur}
                  onClick={() => setModele(m.valeur)}
                  className={cn("h-10 cursor-pointer rounded-sm text-label transition-colors", modele === m.valeur ? "bg-surface text-ink shadow-sm" : "text-text-muted hover:text-ink")}
                >
                  {m.libelle}
                </button>
              ))}
            </div>
            {modele !== "NOTE" ? (
              <div className="grid grid-cols-3 gap-3">
                {types.map((type) => (
                  <div key={type} className="flex flex-col gap-1.5">
                    <Label htmlFor={`poids-${type}`}>{type} (%)</Label>
                    <Input id={`poids-${type}`} inputMode="numeric" value={poids[type] ?? ""} onChange={(e) => setPoids({ ...poids, [type]: e.target.value })} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-body-sm text-text-muted">Une seule note, qui compte pour 100 % (sport, discipline, stage…).</p>
            )}
            <p className={cn("text-body-sm", total === 100 ? "text-text-muted" : "text-warning")}>Total : {total} %</p>
            {erreurs.composantes?.map((m) => (
              <p key={m} className="text-caption text-danger">{m}</p>
            ))}
          </fieldset>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">Annuler</Button>
            </DialogClose>
            <Button type="submit" disabled={enregistrer.isPending || !valeurs.code || !valeurs.intitule}>
              {enregistrer.isPending ? "Enregistrement…" : ec ? "Enregistrer l'EC" : "Ajouter l'EC"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function FenetreParametres({ valeurs: initiales, onFermer }: { valeurs: Record<string, string>; onFermer: () => void }) {
  const clientRequetes = useQueryClient();
  const [valeurs, setValeurs] = useState(initiales);
  const enregistrer = useMutation({
    mutationFn: () => {
      const modifiees = Object.fromEntries(Object.entries(valeurs).filter(([cle, v]) => v !== initiales[cle]));
      return appelerApi<Record<string, string>>("/parametres/", { methode: "PATCH", corps: modifiees });
    },
    onSuccess: (donnees) => {
      clientRequetes.setQueryData(["parametres"], donnees);
      onFermer();
    },
  });
  const erreurs = enregistrer.error instanceof ErreurApi ? enregistrer.error.erreurs : {};

  return (
    <Dialog open onOpenChange={(o) => !o && onFermer()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Paramètres</DialogTitle>
          <DialogDescription>Valeurs utilisées par le serveur pour les calculs et les contrôles. Une modification s'applique aussitôt.</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            enregistrer.mutate();
          }}
          noValidate
        >
          {enregistrer.error && !(enregistrer.error instanceof ErreurApi && enregistrer.error.statut === 400) && <Alert variant="danger">{enregistrer.error.message}</Alert>}
          {Object.keys(valeurs).map((cle) => (
            <ChampTexte key={cle} libelle={LIBELLES_PARAMETRES[cle] ?? cle} value={valeurs[cle]} onChange={(e) => setValeurs({ ...valeurs, [cle]: e.target.value })} erreurs={erreurs[cle]} />
          ))}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">Annuler</Button>
            </DialogClose>
            <Button type="submit" disabled={enregistrer.isPending || Object.entries(valeurs).every(([cle, v]) => v === initiales[cle])}>
              {enregistrer.isPending ? "Enregistrement…" : "Enregistrer les paramètres"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
