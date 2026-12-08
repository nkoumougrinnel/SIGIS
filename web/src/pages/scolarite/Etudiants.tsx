import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Search, UsersRound } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { BadgeStatut, Chargement, EnTetePage, ErreurChargement, EtatVide, Pagination, tableau } from "@/components/commun";
import { ChampListe } from "@/components/formulaire";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { appelerApi, type Page } from "@/lib/api";
import { formaterNiveau } from "@/lib/format";
import { STATUT_INSCRIPTION } from "@/lib/libelles";
import type { EtudiantResume } from "@/lib/types";
import { cn } from "@/lib/utils";

const NIVEAUX = [{ valeur: "", libelle: "Tous" }, ...[1, 2, 3].map((n) => ({ valeur: String(n), libelle: `ITT${n}` }))];

/** F24 · Rechercher un étudiant ; F20 · accès à l'import. */
export function Etudiants() {
  const navigate = useNavigate();
  const [recherche, setRecherche] = useState("");
  const [niveau, setNiveau] = useState("");
  const [page, setPage] = useState(1);

  const parametres = new URLSearchParams({ page: String(page) });
  if (recherche.trim()) parametres.set("q", recherche.trim());
  if (niveau) parametres.set("niveau", niveau);
  const liste = useQuery({
    queryKey: ["etudiants", "liste", recherche.trim(), niveau, page],
    queryFn: () => appelerApi<Page<EtudiantResume>>(`/etudiants/?${parametres}`),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Étudiants"
        description="Recherchez un étudiant pour ouvrir son dossier : identité, inscriptions, notes et historique."
        action={
          <Button asChild>
            <Link to="/etudiants/import">Importer des étudiants</Link>
          </Button>
        }
      />

      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-end gap-4 border-b border-border p-4">
          <div className="relative w-80 max-w-full">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
            <Input
              type="search"
              aria-label="Rechercher par nom, matricule ou e-mail"
              placeholder="Nom, matricule ou e-mail"
              className="pl-9"
              value={recherche}
              onChange={(e) => {
                setRecherche(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <ChampListe
            libelle="Niveau"
            className="w-40"
            value={niveau}
            onChange={(e) => {
              setNiveau(e.target.value);
              setPage(1);
            }}
            options={NIVEAUX}
          />
        </div>

        {liste.isError ? (
          <ErreurChargement erreur={liste.error} onReessayer={() => liste.refetch()} />
        ) : liste.isPending ? (
          <Chargement texte="Chargement des étudiants…" />
        ) : liste.data.count === 0 ? (
          <EtatVide
            icone={UsersRound}
            action={
              !recherche.trim() && !niveau ? (
                <Button variant="outline" asChild>
                  <Link to="/etudiants/import">Importer des étudiants</Link>
                </Button>
              ) : undefined
            }
          >
            {recherche.trim() || niveau
              ? "Aucun étudiant ne correspond à cette recherche. Vérifiez l'orthographe ou cherchez par matricule."
              : "Aucun étudiant pour l'instant. Ils apparaissent à la validation des dossiers d'admission, ou par import pour les niveaux 2 et 3."}
          </EtatVide>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className={cn(tableau.table, "min-w-[640px]")}>
                <thead className={tableau.thead}>
                  <tr className="border-b border-border">
                    <th scope="col" className={tableau.th}>Matricule</th>
                    <th scope="col" className={tableau.th}>Noms et prénoms</th>
                    <th scope="col" className={tableau.th}>Niveau</th>
                    <th scope="col" className={tableau.th}>Classe · groupe</th>
                    <th scope="col" className={tableau.th}>Inscription</th>
                  </tr>
                </thead>
                <tbody>
                  {liste.data.results.map((e) => (
                    <tr key={e.id} className={cn(tableau.ligne, "cursor-pointer hover:bg-neutral-bg")} onClick={() => navigate(`/etudiants/${e.id}`)}>
                      <td className={cn(tableau.td, "tabular-nums")}>{e.matricule}</td>
                      <th scope="row" className="px-4 py-2 text-left font-semibold">
                        <Link to={`/etudiants/${e.id}`} className="text-ink hover:text-action hover:underline" onClick={(ev) => ev.stopPropagation()}>
                          {e.nom_complet}
                        </Link>
                      </th>
                      <td className={tableau.td}>
                        {formaterNiveau(e.inscription?.niveau)}
                        {e.inscription?.specialite && e.inscription.specialite !== "TC" ? ` · ${e.inscription.specialite}` : ""}
                      </td>
                      <td className={tableau.td}>{e.inscription ? [e.inscription.classe, e.inscription.groupe_tp].filter(Boolean).join(" · ") || "Non placé" : "—"}</td>
                      <td className={tableau.td}>{e.inscription ? <BadgeStatut statut={STATUT_INSCRIPTION[e.inscription.statut]} /> : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} total={liste.data.count} onPage={setPage} unite={["étudiant", "étudiants"]} />
          </>
        )}
      </Card>
    </div>
  );
}
