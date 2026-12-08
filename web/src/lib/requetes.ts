import { useQuery } from "@tanstack/react-query";
import { appelerApi, toutesLesPages } from "./api";
import type { Annee, Parametres, Periode, PersonneResume, Section, Specialite, UE } from "./types";

/** Requêtes partagées par plusieurs écrans (listes de référence). */

export function useAnnees() {
  return useQuery({ queryKey: ["annees"], queryFn: () => toutesLesPages<Annee>("/annees/") });
}

/** L'année active (une seule à la fois, docs/uml/04-etats.md), ou null. */
export function useAnneeActive() {
  const annees = useAnnees();
  return { ...annees, data: annees.data ? (annees.data.find((a) => a.statut === "ACTIVE") ?? null) : undefined };
}

export function useSpecialites() {
  return useQuery({ queryKey: ["specialites"], queryFn: () => toutesLesPages<Specialite>("/specialites/"), staleTime: Infinity });
}

export function useSections(filtres: { niveau?: number; type?: Section["type"] } = {}, actif = true) {
  const parametres = new URLSearchParams();
  if (filtres.niveau) parametres.set("niveau", String(filtres.niveau));
  if (filtres.type) parametres.set("type", filtres.type);
  return useQuery({
    queryKey: ["sections", filtres],
    queryFn: () => toutesLesPages<Section>(`/sections/?${parametres}`),
    enabled: actif,
  });
}

export function useUes(semestre: number | null, specialite?: string) {
  const parametres = new URLSearchParams();
  if (semestre) parametres.set("semestre", String(semestre));
  if (specialite) parametres.set("specialite", specialite);
  return useQuery({
    queryKey: ["ues", semestre, specialite ?? null],
    queryFn: () => toutesLesPages<UE>(`/ues/?${parametres}`),
    enabled: semestre !== null,
  });
}

export function usePeriodes() {
  return useQuery({ queryKey: ["periodes"], queryFn: () => toutesLesPages<Periode>("/periodes/") });
}

export function useParametres(actif = true) {
  return useQuery({ queryKey: ["parametres"], queryFn: () => appelerApi<Parametres>("/parametres/"), enabled: actif });
}

/** Enseignants actifs (GET /comptes/?role=ENSEIGNANT, toutes les pages). */
export function useEnseignants() {
  return useQuery({
    queryKey: ["comptes", "enseignants"],
    queryFn: async () => {
      const comptes = await toutesLesPages<PersonneResume & { actif: boolean }>("/comptes/?role=ENSEIGNANT");
      return comptes.filter((c) => c.actif);
    },
  });
}
