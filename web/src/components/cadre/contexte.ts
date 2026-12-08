import { useQuery } from "@tanstack/react-query";
import { appelerApi } from "@/lib/api";
import { useAnneeActive } from "@/lib/requetes";
import { useSession } from "@/lib/session";
import type { VaguePublique } from "@/lib/types";

/**
 * Contexte de la barre du haut (design system, « Mise en page ») :
 * l'année pour le personnel, le matricule pour l'étudiant, l'admission pour le candidat.
 */
export function useContexteBarre(): string | undefined {
  const { utilisateur } = useSession();
  const role = utilisateur?.role;
  const personnel = role === "ADMIN" || role === "SCOLARITE" || role === "ENSEIGNANT";
  const annee = useAnneeActive();
  const vague = useQuery({
    queryKey: ["admission", "vague"],
    queryFn: () => appelerApi<VaguePublique>("/admission/vague/", { authentifie: false }),
    enabled: role === "CANDIDAT",
  });

  if (personnel) {
    if (annee.data) return `Année ${annee.data.libelle}`;
    if (annee.data === null) return "Aucune année active";
    return undefined;
  }
  if (role === "ETUDIANT") return utilisateur?.matricule ? `Matricule ${utilisateur.matricule}` : "Espace étudiant";
  if (role === "CANDIDAT") return vague.data ? `Admission ITT1 · année ${vague.data.annee}` : "Admission";
  return undefined;
}
