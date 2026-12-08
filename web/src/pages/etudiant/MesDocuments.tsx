import { FileText } from "lucide-react";
import { useState } from "react";
import { BadgeStatut, Chargement, EnTetePage, ErreurChargement } from "@/components/commun";
import { ChampListe } from "@/components/formulaire";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { STATUT_INSCRIPTION } from "@/lib/libelles";
import { useSession } from "@/lib/session";
import { semestresDuNiveau, useMonInscription, useTelechargement } from "./commun";

/** F14, F23 · Relevé de notes et attestation de scolarité en PDF, produits par le serveur. */
export function MesDocuments() {
  const { utilisateur } = useSession();
  const inscription = useMonInscription();
  const [semestre, setSemestre] = useState<number | null>(null);
  const releve = useTelechargement();
  const attestation = useTelechargement();
  const matricule = utilisateur?.matricule ?? "etudiant";

  if (inscription.isPending) return <Chargement />;
  if (inscription.isError) return <ErreurChargement erreur={inscription.error} onReessayer={() => inscription.refetch()} />;
  const i = inscription.data;
  const semestres = semestresDuNiveau(i.niveau);
  const s = semestre ?? semestres[0];
  const validee = i.statut === "VALIDEE";

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage titre="Mes documents" description="Documents officiels générés par le serveur à partir de votre dossier." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-4 p-6">
          <div className="flex items-center gap-3">
            <FileText className="size-6 text-action" aria-hidden />
            <CardTitle>Relevé de notes</CardTitle>
          </div>
          <p className="text-body-sm text-text-muted">Notes publiées du semestre, moyennes des UE et crédits acquis.</p>
          <ChampListe
            libelle="Semestre"
            className="w-48"
            value={String(s)}
            onChange={(e) => setSemestre(Number(e.target.value))}
            options={semestres.map((n) => ({ valeur: String(n), libelle: `Semestre ${n}` }))}
          />
          {releve.error && <Alert variant="danger">{releve.error.message}</Alert>}
          <div>
            <Button disabled={releve.isPending} onClick={() => releve.mutate({ chemin: `/etudiants/moi/releve/?semestre=${s}`, nom: `releve-S${s}-${matricule}.pdf` })}>
              {releve.isPending ? "Préparation du PDF…" : "Télécharger le relevé"}
            </Button>
          </div>
        </Card>
        <Card className="flex flex-col gap-4 p-6">
          <div className="flex items-center gap-3">
            <FileText className="size-6 text-action" aria-hidden />
            <CardTitle>Attestation de scolarité</CardTitle>
          </div>
          <p className="text-body-sm text-text-muted">
            Année {i.annee} · ITT{i.niveau}. Disponible une fois votre inscription validée par la scolarité.
          </p>
          <p className="flex items-center gap-2 text-body-sm text-ink">
            Inscription : <BadgeStatut statut={STATUT_INSCRIPTION[i.statut]} />
          </p>
          {attestation.error && <Alert variant="danger">{attestation.error.message}</Alert>}
          <div>
            <Button variant="outline" disabled={!validee || attestation.isPending} onClick={() => attestation.mutate({ chemin: "/etudiants/moi/attestation/", nom: `attestation-${matricule}.pdf` })}>
              {attestation.isPending ? "Préparation du PDF…" : "Télécharger l'attestation"}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
