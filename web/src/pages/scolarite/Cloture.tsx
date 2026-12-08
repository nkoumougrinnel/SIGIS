import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { useState } from "react";
import { BadgeStatut, Chargement, EnTetePage, ErreurChargement, EtatVide, FenetreConfirmation, Pagination, TAILLE_PAGE, tableau } from "@/components/commun";
import { ChampTexte } from "@/components/formulaire";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, CarteChiffre } from "@/components/ui/card";
import { appelerApi, ErreurApi } from "@/lib/api";
import { pluriel } from "@/lib/format";
import { DECISION } from "@/lib/libelles";
import { useAnneeActive } from "@/lib/requetes";
import type { ApercuCloture, BilanCloture } from "@/lib/types";
import { cn } from "@/lib/utils";

/** F22 · Clôture de l'année : aperçu calculé par le serveur, confirmation irréversible (RG-VAL-08, RG-VAL-09). */
export function Cloture() {
  const clientRequetes = useQueryClient();
  const annee = useAnneeActive();
  const apercu = useQuery({
    queryKey: ["cloture", annee.data?.id],
    queryFn: () => appelerApi<ApercuCloture>(`/annees/${annee.data!.id}/cloture/apercu/`),
    enabled: Boolean(annee.data),
  });
  const [ouverte, setOuverte] = useState(false);
  const [saisie, setSaisie] = useState("");
  const [bilan, setBilan] = useState<BilanCloture | null>(null);
  const [page, setPage] = useState(1);

  const cloturer = useMutation({
    mutationFn: () => appelerApi<BilanCloture>(`/annees/${annee.data!.id}/cloturer/`, { methode: "POST", corps: { confirmation: saisie.trim() } }),
    onSuccess: (b) => {
      setOuverte(false);
      setBilan(b);
      clientRequetes.invalidateQueries({ queryKey: ["annees"] });
      clientRequetes.invalidateQueries({ queryKey: ["inscriptions"] });
    },
  });
  const erreurs = cloturer.error instanceof ErreurApi ? cloturer.error.erreurs : {};
  const libelle = bilan?.annee ?? annee.data?.libelle ?? "";
  const a = apercu.data;
  const bloquee = Boolean(a && a.bloquants.length > 0);

  if (bilan)
    return (
      <div className="flex flex-col gap-6">
        <EnTetePage titre="Clôture de l'année" />
        <Alert variant="succes">
          L'année {bilan.annee} est clôturée : les décisions sont figées. {pluriel(bilan.inscriptions_creees, "inscription proposée a été créée", "inscriptions proposées ont été créées")} pour{" "}
          {bilan.annee_suivante}, dettes comprises.
        </Alert>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <CarteChiffre libelle="Admis" valeur={bilan.admis} />
          <CarteChiffre libelle="Admis avec dette" valeur={bilan.admis_avec_dette} />
          <CarteChiffre libelle="Redoublants" valeur={bilan.redoublants} />
          <CarteChiffre libelle="Inscriptions créées" valeur={bilan.inscriptions_creees} />
        </div>
      </div>
    );

  const etudiants = a?.etudiants ?? [];
  const visibles = etudiants.slice((page - 1) * TAILLE_PAGE, page * TAILLE_PAGE);

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Clôture de l'année"
        description="Après le rattrapage, la clôture fige les décisions de jury et crée les inscriptions proposées de l'année suivante, dettes comprises."
        action={
          annee.data ? (
            <Button variant="destructive" disabled={!a || bloquee} onClick={() => setOuverte(true)}>
              Clôturer l'année {libelle}
            </Button>
          ) : undefined
        }
      />

      {annee.isPending && <Chargement />}
      {annee.isError && <ErreurChargement erreur={annee.error} />}
      {annee.data === null && (
        <Card>
          <EtatVide icone={Lock}>Aucune année active à clôturer.</EtatVide>
        </Card>
      )}

      {apercu.isPending && annee.data && <Chargement texte="Calcul de l'aperçu par le serveur…" />}
      {apercu.isError && <ErreurChargement erreur={apercu.error} onReessayer={() => apercu.refetch()} />}
      {a && (
        <>
          {bloquee && (
            <Alert variant="attente">
              <p className="font-semibold">La clôture sera refusée tant que :</p>
              <ul className="mt-1 list-disc pl-5">
                {a.bloquants.slice(0, 3).map((b) => (
                  <li key={b.code}>{b.detail}</li>
                ))}
              </ul>
              {a.bloquants.length > 3 && <p>et {a.bloquants.length - 3} autres.</p>}
            </Alert>
          )}
          {a.inscriptions_non_validees > 0 && (
            <Alert variant="info">
              {pluriel(a.inscriptions_non_validees, "inscription n'est pas validée", "inscriptions ne sont pas validées")} : seules les inscriptions validées sont jugées à la clôture.
            </Alert>
          )}
          <Card className="p-6">
            <CardTitle>
              Ce que la clôture va produire · {a.annee}
              {a.annee_suivante ? ` → ${a.annee_suivante}` : ""}
            </CardTitle>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <CarteChiffre libelle="Admis" valeur={a.admis} />
              <CarteChiffre libelle="Admis avec dette" valeur={a.admis_avec_dette} />
              <CarteChiffre libelle="Redoublants" valeur={a.redoublants} />
              <CarteChiffre libelle="Passages refusés" valeur={a.passages_refuses} />
              <CarteChiffre libelle="Inscriptions à créer" valeur={a.inscriptions_a_creer} />
            </div>
            <p className="mt-4 text-body-sm text-text-muted">
              Chiffres calculés par le serveur à partir des notes publiées. Un passage est refusé quand une dette du niveau précédent n'est pas soldée (RG-VAL-08). Rien n'est encore figé.
            </p>
          </Card>

          <Card className="overflow-hidden p-0">
            {etudiants.length === 0 ? (
              <EtatVide icone={Lock}>Aucune inscription validée à juger pour cette année.</EtatVide>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className={cn(tableau.table, "min-w-[760px]")}>
                    <thead className={tableau.thead}>
                      <tr className="border-b border-border">
                        <th scope="col" className={tableau.th}>Matricule</th>
                        <th scope="col" className={tableau.th}>Noms et prénoms</th>
                        <th scope="col" className={tableau.th}>Niveau</th>
                        <th scope="col" className={tableau.thNombre}>Crédits</th>
                        <th scope="col" className={tableau.th}>Décision</th>
                        <th scope="col" className={tableau.th}>Année suivante</th>
                        <th scope="col" className={tableau.th}>Dettes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibles.map((e) => (
                        <tr key={e.matricule} className={tableau.ligne}>
                          <td className={cn(tableau.td, "tabular-nums")}>{e.matricule}</td>
                          <th scope="row" className="px-4 py-2 text-left font-semibold text-ink">{e.nom_complet}</th>
                          <td className={tableau.td}>ITT{e.niveau}</td>
                          <td className={tableau.tdNombre}>{e.credits}</td>
                          <td className={tableau.td}>
                            <BadgeStatut statut={DECISION[e.decision]} />
                          </td>
                          <td className={tableau.td}>
                            {e.niveau_suivant === null ? "Cycle terminé" : `ITT${e.niveau_suivant}`}
                            {e.passage_refuse && (
                              <Badge variant="danger" className="ml-2">
                                Passage refusé
                              </Badge>
                            )}
                          </td>
                          <td className={cn(tableau.td, "tabular-nums")}>{e.dettes.length ? e.dettes.join(", ") : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {etudiants.length > TAILLE_PAGE && <Pagination page={page} total={etudiants.length} onPage={setPage} unite={["étudiant", "étudiants"]} />}
              </>
            )}
          </Card>
        </>
      )}

      <FenetreConfirmation
        ouverte={ouverte}
        onFermer={() => {
          cloturer.reset();
          setSaisie("");
          setOuverte(false);
        }}
        titre={`Clôturer l'année ${libelle}`}
        description={
          a
            ? `${a.admis} admis, ${a.admis_avec_dette} admis avec dette, ${a.redoublants} redoublants ; ${pluriel(a.inscriptions_a_creer, "inscription proposée", "inscriptions proposées")} pour ${a.annee_suivante ?? "l'année suivante"}. Les décisions seront figées et aucune note ne pourra plus être modifiée. Cette action est irréversible.`
            : undefined
        }
        libelleAction={`Clôturer l'année ${libelle}`}
        libelleEnCours="Clôture…"
        danger
        desactive={saisie.trim() !== libelle}
        enCours={cloturer.isPending}
        erreur={cloturer.error instanceof ErreurApi && cloturer.error.statut === 400 ? null : cloturer.error}
        onConfirmer={() => cloturer.mutate()}
      >
        <ChampTexte libelle={`Pour confirmer, saisissez « ${libelle} »`} autoComplete="off" value={saisie} onChange={(e) => setSaisie(e.target.value)} erreurs={erreurs.confirmation} />
      </FenetreConfirmation>
    </div>
  );
}
