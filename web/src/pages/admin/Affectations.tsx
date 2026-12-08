import { keepPreviousData, useMutation, useQuery, useQueries, useQueryClient } from "@tanstack/react-query";
import { Link2 } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Chargement, EnTetePage, ErreurChargement, EtatVide, FenetreConfirmation, Pagination, tableau } from "@/components/commun";
import { ChampListe } from "@/components/formulaire";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { appelerApi, ErreurApi, toutesLesPages, type Page } from "@/lib/api";
import { formaterPonderation } from "@/lib/format";
import { INTERVENTION } from "@/lib/libelles";
import { useEnseignants, useSections } from "@/lib/requetes";
import type { Affectation, Intervention, UE } from "@/lib/types";
import { cn } from "@/lib/utils";

const NIVEAUX = [1, 2, 3].map((n) => ({ valeur: String(n), libelle: `ITT${n}` }));

/** UE des deux semestres d'un niveau (S1 et S2 → ITT1), toutes spécialités. */
function useUesDuNiveau(niveau: number) {
  const requetes = useQueries({
    queries: [niveau * 2 - 1, niveau * 2].map((semestre) => ({
      queryKey: ["ues", semestre, null],
      queryFn: () => toutesLesPages<UE>(`/ues/?semestre=${semestre}`),
    })),
  });
  const pret = requetes.every((r) => r.data);
  return { data: pret ? requetes.flatMap((r) => r.data!) : undefined, isError: requetes.some((r) => r.isError) };
}

/** F05 · Affectations des enseignants (maquette Admin-affectations). */
export function Affectations() {
  const [niveau, setNiveau] = useState(1);
  const [ec, setEc] = useState("");
  const [enseignant, setEnseignant] = useState("");
  const [page, setPage] = useState(1);
  const [retrait, setRetrait] = useState<Affectation | null>(null);

  const ues = useUesDuNiveau(niveau);
  const enseignants = useEnseignants();
  const classes = useSections({ niveau, type: "CLASSE" });

  const parametres = new URLSearchParams({ niveau: String(niveau), page: String(page) });
  if (ec) parametres.set("ec", ec);
  if (enseignant) parametres.set("enseignant", enseignant);
  const liste = useQuery({
    queryKey: ["affectations", "liste", niveau, ec, enseignant, page],
    queryFn: () => appelerApi<Page<Affectation>>(`/affectations/?${parametres}`),
    placeholderData: keepPreviousData,
  });

  // Toutes les affectations du niveau, pour repérer les EC sans titulaire.
  const toutes = useQuery({
    queryKey: ["affectations", "niveau", niveau],
    queryFn: () => toutesLesPages<Affectation>(`/affectations/?niveau=${niveau}`),
  });

  const sansTitulaire = useMemo(() => {
    if (!ues.data || !classes.data || !toutes.data) return [];
    const manquants: { ec: string; code: string; classe: string }[] = [];
    for (const ue of ues.data) {
      for (const classe of classes.data.filter((c) => c.specialite === ue.specialite)) {
        for (const e of ue.ecs) {
          const titulaire = toutes.data.some((a) => a.ec.id === e.id && a.section.id === classe.id && a.intervention === "CLASSE");
          if (!titulaire) manquants.push({ ec: e.intitule, code: e.code, classe: classe.libelle });
        }
      }
    }
    return manquants;
  }, [ues.data, classes.data, toutes.data]);

  const optionsEc = [{ valeur: "", libelle: "Tous les EC" }, ...(ues.data ?? []).flatMap((ue) => ue.ecs.map((e) => ({ valeur: String(e.id), libelle: `${e.code} ${e.intitule} · UE ${ue.code}` })))];
  const optionsEnseignants = [{ valeur: "", libelle: "Tous" }, ...(enseignants.data ?? []).map((e) => ({ valeur: String(e.id), libelle: e.nom_complet }))];

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage titre="Affectations" description="Qui enseigne et note chaque EC, par classe ou groupe de TP." />

      {sansTitulaire.length > 0 && (
        <Alert variant="attente">
          <p>
            <strong>
              {sansTitulaire.length} EC sans titulaire
            </strong>{" "}
            en ITT{niveau} :{" "}
            {sansTitulaire
              .slice(0, 3)
              .map((m) => `${m.ec} (${m.code}) · ${m.classe}`)
              .join(" ; ")}
            {sansTitulaire.length > 3 && ` et ${sansTitulaire.length - 3} autres`}. Leurs notes ne pourront pas être saisies.
          </p>
        </Alert>
      )}

      <div className="flex flex-wrap gap-4">
        <ChampListe
          libelle="Niveau"
          className="w-40"
          value={String(niveau)}
          onChange={(e) => {
            setNiveau(Number(e.target.value));
            setEc("");
            setPage(1);
          }}
          options={NIVEAUX}
        />
        <ChampListe
          libelle="EC"
          className="w-80 max-w-full"
          value={ec}
          onChange={(e) => {
            setEc(e.target.value);
            setPage(1);
          }}
          options={optionsEc}
        />
        <ChampListe
          libelle="Enseignant"
          className="w-64 max-w-full"
          value={enseignant}
          onChange={(e) => {
            setEnseignant(e.target.value);
            setPage(1);
          }}
          options={optionsEnseignants}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <Card className="overflow-hidden p-0">
          {liste.isError ? (
            <ErreurChargement erreur={liste.error} onReessayer={() => liste.refetch()} />
          ) : liste.isPending ? (
            <Chargement texte="Chargement des affectations…" />
          ) : liste.data.count === 0 ? (
            <EtatVide icone={Link2}>
              {ec || enseignant ? "Aucune affectation ne correspond à ces filtres." : `Aucune affectation en ITT${niveau}. Utilisez le formulaire pour affecter un premier enseignant.`}
            </EtatVide>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className={cn(tableau.table, "min-w-[760px]")}>
                  <thead className={tableau.thead}>
                    <tr className="border-b border-border">
                      <th scope="col" className={tableau.th}>EC</th>
                      <th scope="col" className={tableau.th}>UE</th>
                      <th scope="col" className={tableau.th}>Classe ou groupe</th>
                      <th scope="col" className={tableau.th}>Rôle</th>
                      <th scope="col" className={tableau.th}>Enseignant</th>
                      <th scope="col" className={tableau.th}>Pondération</th>
                      <th scope="col" className={tableau.th}><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {liste.data.results.map((a) => (
                      <tr key={a.id} className={tableau.ligne}>
                        <th scope="row" className="px-4 py-2 font-semibold text-ink">
                          {a.ec.intitule}
                          <span className="block text-caption font-normal text-text-muted">{a.ec.code}</span>
                        </th>
                        <td className={tableau.td}>{a.ue}</td>
                        <td className={tableau.td}>{a.section.libelle}</td>
                        <td className={tableau.td}>
                          <Badge variant={a.intervention === "CLASSE" ? "selection" : "neutre"}>{INTERVENTION[a.intervention].libelle}</Badge>
                        </td>
                        <td className={tableau.td}>{a.enseignant.nom_complet}</td>
                        <td className={tableau.td}>{a.intervention === "TP" ? "TP" : formaterPonderation(a.ec.composantes)}</td>
                        <td className={tableau.td}>
                          <Button variant="link" size="inline" onClick={() => setRetrait(a)}>
                            Retirer
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={page} total={liste.data.count} onPage={setPage} unite={["affectation", "affectations"]} />
            </>
          )}
        </Card>

        <NouvelleAffectation niveau={niveau} ues={ues.data ?? []} enseignants={enseignants.data ?? []} />
      </div>

      <FenetreRetrait affectation={retrait} onFermer={() => setRetrait(null)} />
    </div>
  );
}

function NouvelleAffectation({ niveau, ues, enseignants }: { niveau: number; ues: UE[]; enseignants: { id: number; nom_complet: string }[] }) {
  const clientRequetes = useQueryClient();
  const vide = { ec: "", section: "", intervention: "CLASSE" as Intervention, enseignant: "" };
  const [valeurs, setValeurs] = useState(vide);
  const [envoye, setEnvoye] = useState(false);
  const sections = useSections({ niveau, type: valeurs.intervention === "CLASSE" ? "CLASSE" : "GROUPE_TP" });

  const creer = useMutation({
    mutationFn: () =>
      appelerApi<Affectation>("/affectations/", {
        methode: "POST",
        corps: { ec: Number(valeurs.ec), section: Number(valeurs.section), intervention: valeurs.intervention, enseignant: Number(valeurs.enseignant) },
      }),
    onSuccess: () => {
      clientRequetes.invalidateQueries({ queryKey: ["affectations"] });
      setValeurs(vide);
      setEnvoye(false);
    },
  });

  const erreursServeur = creer.error instanceof ErreurApi ? creer.error.erreurs : {};
  const erreurs: Record<string, string[] | undefined> = {
    ec: erreursServeur.ec ?? (envoye && !valeurs.ec ? ["Choisissez l'EC à affecter."] : undefined),
    section: erreursServeur.section ?? (envoye && !valeurs.section ? ["Choisissez la classe ou le groupe."] : undefined),
    intervention: erreursServeur.intervention,
    enseignant: erreursServeur.enseignant ?? (envoye && !valeurs.enseignant ? ["Choisissez l'enseignant à affecter."] : undefined),
  };

  function soumettre(e: FormEvent) {
    e.preventDefault();
    setEnvoye(true);
    if (valeurs.ec && valeurs.section && valeurs.enseignant) creer.mutate();
  }

  return (
    <Card className="p-6">
      <CardTitle>Nouvelle affectation</CardTitle>
      <form className="mt-4 flex flex-col gap-4" onSubmit={soumettre} noValidate>
        {creer.isSuccess && <Alert variant="succes">L'affectation est enregistrée.</Alert>}
        {creer.error && !(creer.error instanceof ErreurApi && creer.error.statut === 400) && <Alert variant="danger">{creer.error.message}</Alert>}
        <ChampListe
          libelle="EC"
          value={valeurs.ec}
          onChange={(e) => setValeurs({ ...valeurs, ec: e.target.value })}
          options={[{ valeur: "", libelle: "Choisir un EC" }, ...ues.flatMap((ue) => ue.ecs.map((ec) => ({ valeur: String(ec.id), libelle: `${ec.code} ${ec.intitule} · UE ${ue.code}` })))]}
          erreurs={erreurs.ec}
        />
        <ChampListe
          libelle="Rôle"
          value={valeurs.intervention}
          onChange={(e) => setValeurs({ ...valeurs, intervention: e.target.value as Intervention, section: "" })}
          options={(["CLASSE", "TP"] as Intervention[]).map((i) => ({ valeur: i, libelle: INTERVENTION[i].detail }))}
          erreurs={erreurs.intervention}
        />
        <ChampListe
          libelle="Classe ou groupe"
          value={valeurs.section}
          onChange={(e) => setValeurs({ ...valeurs, section: e.target.value })}
          options={[{ valeur: "", libelle: sections.isPending ? "Chargement…" : "Choisir" }, ...(sections.data ?? []).map((s) => ({ valeur: String(s.id), libelle: s.libelle }))]}
          erreurs={erreurs.section}
        />
        <ChampListe
          libelle="Enseignant"
          value={valeurs.enseignant}
          onChange={(e) => setValeurs({ ...valeurs, enseignant: e.target.value })}
          options={[{ valeur: "", libelle: "Choisir un enseignant" }, ...enseignants.map((e) => ({ valeur: String(e.id), libelle: e.nom_complet }))]}
          erreurs={erreurs.enseignant}
        />
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setValeurs(vide);
              setEnvoye(false);
              creer.reset();
            }}
          >
            Annuler
          </Button>
          <Button type="submit" disabled={creer.isPending}>
            {creer.isPending ? "Enregistrement…" : "Enregistrer l'affectation"}
          </Button>
        </div>
        <p className="text-body-sm text-text-muted">Une seule affectation par EC et par classe ou groupe.</p>
      </form>
    </Card>
  );
}

function FenetreRetrait({ affectation, onFermer }: { affectation: Affectation | null; onFermer: () => void }) {
  const clientRequetes = useQueryClient();
  const retirer = useMutation({
    mutationFn: (a: Affectation) => appelerApi<void>(`/affectations/${a.id}/`, { methode: "DELETE" }),
    onSuccess: () => {
      clientRequetes.invalidateQueries({ queryKey: ["affectations"] });
      fermer();
    },
  });
  function fermer() {
    retirer.reset();
    onFermer();
  }
  return (
    <FenetreConfirmation
      ouverte={affectation !== null}
      onFermer={fermer}
      titre="Retirer l'affectation"
      description={
        affectation
          ? `${affectation.enseignant.nom_complet} ne sera plus ${INTERVENTION[affectation.intervention].libelle.toLowerCase()} de ${affectation.ec.intitule} (${affectation.ec.code}) pour ${affectation.section.libelle}. Impossible si des notes ont déjà été saisies.`
          : undefined
      }
      libelleAction="Retirer l'affectation"
      libelleEnCours="Retrait…"
      danger
      enCours={retirer.isPending}
      erreur={retirer.error}
      onConfirmer={() => affectation && retirer.mutate(affectation)}
    />
  );
}
