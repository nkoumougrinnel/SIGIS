import { useMutation, useQuery } from "@tanstack/react-query";
import { appelerApi, enregistrerFichier } from "@/lib/api";
import type { MonInscription } from "@/lib/types";

export function useMonInscription() {
  return useQuery({ queryKey: ["inscriptions", "moi"], queryFn: () => appelerApi<MonInscription>("/inscriptions/moi/courante/") });
}

/** Les deux semestres du niveau (ITT1 : 1 et 2 ; ITT2 : 3 et 4 ; ITT3 : 5 et 6). */
export const semestresDuNiveau = (niveau: number) => [niveau * 2 - 1, niveau * 2];

/** Téléchargement d'un PDF produit par le serveur (relevé F14, attestation F23). */
export function useTelechargement() {
  return useMutation({ mutationFn: ({ chemin, nom }: { chemin: string; nom: string }) => enregistrerFichier(chemin, nom) });
}
