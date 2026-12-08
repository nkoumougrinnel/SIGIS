import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Chargement, EnTetePage, ErreurChargement, EtatVide } from "@/components/commun";
import { ChampListe } from "@/components/formulaire";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { appelerApi } from "@/lib/api";
import { INTERVENTION, TYPE_NOTE } from "@/lib/libelles";
import type { MonAffectation, StatutNote, TypeNote } from "@/lib/types";
import { cn } from "@/lib/utils";

export function useMesAffectations() {
  return useQuery({ queryKey: ["affectations", "moi"], queryFn: () => appelerApi<MonAffectation[]>("/affectations/moi/") });
}

const soumise = (statut: StatutNote | null) => statut === "SOUMISE" || statut === "PUBLIEE";

/** Composante à ouvrir : la première en brouillon, sinon la première à saisir, sinon la première. */
export function composanteAOuvrir(a: MonAffectation): TypeNote | undefined {
  const entrees = Object.entries(a.composantes) as [TypeNote, { statut: StatutNote | null }][];
  return (entrees.find(([, e]) => e.statut === "BROUILLON") ?? entrees.find(([, e]) => e.statut === null) ?? entrees[0])?.[0];
}

/** F10 · Mes affectations et l'avancement de chaque saisie (maquette Mes-affectations). */
export function MesAffectations() {
  const affectations = useMesAffectations();
  const semestres = [...new Set((affectations.data ?? []).map((a) => a.semestre).filter((s): s is number => s !== undefined))].sort();
  const [semestre, setSemestre] = useState<string>("");
  const choisi = semestre || (semestres[0] ? String(semestres[0]) : "");
  const liste = (affectations.data ?? []).filter((a) => !choisi || a.semestre === undefined || String(a.semestre) === choisi);

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Mes affectations"
        description="Choisissez une affectation pour saisir ou consulter ses notes."
        action={
          semestres.length > 1 ? (
            <ChampListe libelle="Semestre" className="w-48" value={choisi} onChange={(e) => setSemestre(e.target.value)} options={semestres.map((s) => ({ valeur: String(s), libelle: `Semestre ${s}` }))} />
          ) : undefined
        }
      />

      {affectations.isPending && <Chargement texte="Chargement de vos affectations…" />}
      {affectations.isError && <ErreurChargement erreur={affectations.error} onReessayer={() => affectations.refetch()} />}
      {affectations.data && liste.length === 0 && (
        <Card>
          <EtatVide icone={BookOpen}>Aucune affectation pour l'instant. L'administrateur vous affecte à des EC pour vos classes ou groupes de TP.</EtatVide>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {liste.map((a) => (
          <CarteAffectation key={a.id} affectation={a} />
        ))}
      </div>

      {liste.length > 0 && (
        <p className="text-caption text-text-muted">Le titulaire saisit CC et SN de sa classe ; l'encadrant de TP saisit seulement la note de TP de son groupe (RG-NOT-03).</p>
      )}
    </div>
  );
}

function CarteAffectation({ affectation: a }: { affectation: MonAffectation }) {
  const composantes = Object.entries(a.composantes) as [TypeNote, { statut: StatutNote | null; saisies: number; effectif?: number }][];
  // Le rattrapage a son propre effectif : les seuls étudiants éligibles (RG-VAL-06).
  const total = composantes.reduce((n, [, e]) => n + (e.effectif ?? a.effectif), 0);
  const saisies = composantes.reduce((n, [, e]) => n + e.saisies, 0);
  const terminee = composantes.every(([, e]) => soumise(e.statut));
  const enBrouillon = composantes.some(([, e]) => e.statut === "BROUILLON");
  const cible = composanteAOuvrir(a);
  const chemin = `/mes-affectations/${a.id}${cible ? `?type=${cible}` : ""}`;

  return (
    <Card className={cn("flex flex-col gap-3 border-l-4 p-6", terminee ? "border-l-success" : "border-l-warning")}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-h3">
          {a.ec.intitule}
          {a.intervention === "TP" ? " · TP" : ""}
        </h2>
        <Badge variant={a.intervention === "CLASSE" ? "selection" : "neutre"}>{INTERVENTION[a.intervention].libelle}</Badge>
      </div>
      <p className="text-body-sm text-text-muted">
        EC {a.ec.code} · UE {a.ue} · {a.section} · {a.effectif} étudiants
      </p>
      <div className="flex flex-wrap gap-2">
        {composantes.map(([type, e]) => (
          <Badge key={type} variant={soumise(e.statut) ? "succes" : e.statut === "BROUILLON" ? "attente" : "neutre"}>
            {TYPE_NOTE[type]} · {e.statut === null ? "à saisir" : e.statut === "BROUILLON" ? "brouillon" : e.statut === "SOUMISE" ? "soumise" : "publiée"}
            {!soumise(e.statut) || a.intervention === "TP" ? ` ${e.saisies}/${e.effectif ?? a.effectif}` : ""}
          </Badge>
        ))}
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-border"
        role="progressbar"
        aria-label="Avancement de la saisie"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={saisies}
      >
        <div className={cn("h-full rounded-full", terminee ? "bg-success" : "bg-action")} style={{ width: `${total ? (saisies / total) * 100 : 0}%` }} />
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <p className="text-body-sm text-text-muted">
          {terminee
            ? composantes.every(([, e]) => e.statut === "PUBLIEE")
              ? "Notes publiées par la scolarité"
              : "En attente de publication par la scolarité"
            : `${saisies} notes saisies sur ${total}`}
        </p>
        {terminee ? (
          <Button variant="outline" asChild>
            <Link to={chemin}>Consulter</Link>
          </Button>
        ) : (
          <Button asChild>
            <Link to={chemin}>{enBrouillon ? "Continuer la saisie" : "Saisir les notes"}</Link>
          </Button>
        )}
      </div>
    </Card>
  );
}
