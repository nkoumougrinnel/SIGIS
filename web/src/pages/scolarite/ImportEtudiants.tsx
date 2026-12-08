import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FileUp } from "lucide-react";
import { useRef, useState } from "react";
import { EnTetePage, tableau } from "@/components/commun";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { appelerApi, ErreurApi } from "@/lib/api";
import { pluriel } from "@/lib/format";
import type { RapportImport } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Colonnes lues par le backend (scolarite/importation.py) ; telephone est facultatif. */
const COLONNES = "matricule ; nom ; prenoms ; date_naissance ; email ; telephone ; niveau ; specialite";

function envoyer(fichier: File, apercu: boolean) {
  const corps = new FormData();
  corps.append("fichier", fichier);
  return appelerApi<RapportImport>(`/etudiants/import/${apercu ? "?apercu=true" : ""}`, { methode: "POST", corps });
}

/** F20 · Import des étudiants déjà inscrits (niveaux 2 et 3) : dépôt, aperçu, confirmation. */
export function ImportEtudiants() {
  const clientRequetes = useQueryClient();
  const champ = useRef<HTMLInputElement>(null);
  const [fichier, setFichier] = useState<File | null>(null);
  const [survol, setSurvol] = useState(false);

  const apercu = useMutation({ mutationFn: (f: File) => envoyer(f, true) });
  const importer = useMutation({
    mutationFn: (f: File) => envoyer(f, false),
    onSuccess: () => clientRequetes.invalidateQueries({ queryKey: ["etudiants"] }),
  });

  function choisir(f: File | undefined) {
    if (!f) return;
    setFichier(f);
    importer.reset();
    apercu.mutate(f);
  }

  const rapport = importer.data ?? apercu.data;
  const erreurFichier = apercu.error instanceof ErreurApi ? (apercu.error.erreurs.fichier?.join(" ") ?? apercu.error.message) : apercu.error?.message;

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Importer des étudiants"
        filAriane={{ libelle: "Étudiants", chemin: "/etudiants", courant: "Import" }}
        description="Étudiants déjà inscrits en niveaux 2 et 3, qui ne passent pas par l'admission. Rien n'est enregistré avant votre confirmation."
      />

      {!importer.data && (
        <Card className="p-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setSurvol(true);
            }}
            onDragLeave={() => setSurvol(false)}
            onDrop={(e) => {
              e.preventDefault();
              setSurvol(false);
              choisir(e.dataTransfer.files[0]);
            }}
            className={cn("flex flex-col items-center gap-3 rounded-lg border-2 border-dashed px-4 py-8 text-center", survol ? "border-action bg-action-subtle" : "border-border")}
          >
            <FileUp className="size-8 text-text-muted" aria-hidden />
            <p className="text-body text-ink">Déposez un fichier CSV ici, ou choisissez-le.</p>
            <p className="text-body-sm text-text-muted">
              CSV encodé en UTF-8, séparateur « ; » ou « , », une ligne d'en-tête avec les colonnes : {COLONNES}. Date au format AAAA-MM-JJ, niveau 2 ou 3, spécialité TC, IR,
              RC ou RT.
            </p>
            <input ref={champ} type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => choisir(e.target.files?.[0])} />
            <Button variant="outline" onClick={() => champ.current?.click()} disabled={apercu.isPending}>
              {apercu.isPending ? "Analyse du fichier…" : fichier ? "Choisir un autre fichier" : "Choisir un fichier"}
            </Button>
            {fichier && <p className="text-caption text-text-muted">{fichier.name}</p>}
          </div>
          {erreurFichier && (
            <Alert variant="danger" className="mt-4">
              {erreurFichier}
            </Alert>
          )}
        </Card>
      )}

      {rapport && !importer.data && (
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div>
              <CardTitle>Aperçu · année {rapport.annee}</CardTitle>
              <p className="text-body-sm text-text-muted">
                {pluriel(rapport.valides, "ligne valide", "lignes valides")} · {pluriel(rapport.en_erreur, "ligne en erreur", "lignes en erreur")}
              </p>
            </div>
            <Button disabled={rapport.en_erreur > 0 || rapport.valides === 0 || importer.isPending} onClick={() => fichier && importer.mutate(fichier)}>
              {importer.isPending ? "Import…" : `Importer ${pluriel(rapport.valides, "étudiant")}`}
            </Button>
          </div>
          {rapport.en_erreur > 0 && (
            <Alert variant="attente" className="mx-4 mb-4">
              L'import se fait en une fois : corrigez les lignes en erreur dans le fichier, puis déposez-le de nouveau.
            </Alert>
          )}
          {importer.error && (
            <Alert variant="danger" className="mx-4 mb-4">
              {importer.error.message}
            </Alert>
          )}
          <TableauRapport rapport={rapport} />
        </Card>
      )}

      {importer.data && (
        <Card className="overflow-hidden p-0">
          <div className="p-4">
            <Alert variant="succes">
              {pluriel(importer.data.valides, "étudiant importé", "étudiants importés")} pour l'année {importer.data.annee}, avec une inscription proposée.
            </Alert>
            <p className="mt-3 text-body-sm text-text-muted">
              Remettez à chacun son mot de passe provisoire en main propre : il ne sera plus affiché. L'étudiant se connecte avec son matricule et devra le changer.
            </p>
          </div>
          <TableauRapport rapport={importer.data} />
          <div className="border-t border-border p-4">
            <Button
              variant="outline"
              onClick={() => {
                importer.reset();
                apercu.reset();
                setFichier(null);
              }}
            >
              Importer un autre fichier
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}

function TableauRapport({ rapport }: { rapport: RapportImport }) {
  const motsDePasse = rapport.lignes.some((l) => l.mot_de_passe_provisoire);
  return (
    <div className="overflow-x-auto">
      <table className={cn(tableau.table, "min-w-[640px]")}>
        <thead className={tableau.thead}>
          <tr className="border-y border-border">
            <th scope="col" className={tableau.th}>Ligne</th>
            <th scope="col" className={tableau.th}>Matricule</th>
            <th scope="col" className={tableau.th}>Noms et prénoms</th>
            <th scope="col" className={tableau.th}>{motsDePasse ? "Mot de passe provisoire" : "Contrôle"}</th>
          </tr>
        </thead>
        <tbody>
          {rapport.lignes.map((l) => (
            <tr key={l.ligne} className={cn(tableau.ligne, !l.valide && "bg-danger-bg")}>
              <td className={cn(tableau.td, "tabular-nums")}>{l.ligne}</td>
              <td className={cn(tableau.td, "tabular-nums")}>{l.matricule || "—"}</td>
              <td className={cn(tableau.td, "font-semibold text-ink")}>{l.nom_complet || "—"}</td>
              <td className={tableau.td}>
                {l.mot_de_passe_provisoire ? (
                  <span className="font-display tracking-widest text-ink tabular-nums">{l.mot_de_passe_provisoire}</span>
                ) : l.valide ? (
                  <Badge variant="succes">Valide</Badge>
                ) : (
                  <span className="text-danger">{l.erreurs.join(" ")}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
