import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { BadgeStatut, Chargement, EnTetePage, ErreurChargement, FenetreConfirmation, ListeInfos } from "@/components/commun";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { appelerApi } from "@/lib/api";
import { formaterCredits, formaterSeuil, pluriel } from "@/lib/format";
import { STATUT_INSCRIPTION } from "@/lib/libelles";
import { useMonInscription } from "./commun";

/** F09 · Mon inscription proposée : UE et EC de l'année, dettes, confirmation (RG-INS-02, RG-INS-03). */
export function MonInscription() {
  const clientRequetes = useQueryClient();
  const inscription = useMonInscription();
  const [confirmation, setConfirmation] = useState(false);
  const confirmer = useMutation({
    mutationFn: () => appelerApi("/inscriptions/moi/courante/confirmer/", { methode: "POST" }),
    onSuccess: () => {
      setConfirmation(false);
      clientRequetes.invalidateQueries({ queryKey: ["inscriptions", "moi"] });
      clientRequetes.invalidateQueries({ queryKey: ["tableau-de-bord"] });
    },
  });

  if (inscription.isPending) return <Chargement texte="Chargement de votre inscription…" />;
  if (inscription.isError) return <ErreurChargement erreur={inscription.error} onReessayer={() => inscription.refetch()} />;
  const i = inscription.data;
  const dettes = i.ues.flatMap((ue) => ue.ecs.filter((ec) => ec.en_dette));
  const semestres = [...new Set(i.ues.map((ue) => ue.semestre))].sort();

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Mon inscription"
        surtitre={`Année ${i.annee}`}
        description="Les UE de votre niveau sont toutes suivies, optionnelles comprises ; il n'y a pas de choix à faire."
        action={
          i.statut === "PROPOSEE" ? <Button onClick={() => setConfirmation(true)}>Confirmer mon inscription</Button> : undefined
        }
      />

      {i.statut === "CONFIRMEE" && <Alert variant="info">Inscription confirmée. La scolarité vous place dans une classe et un groupe de TP, puis la valide.</Alert>}
      {i.statut === "VALIDEE" && <Alert variant="succes">Inscription validée par la scolarité. Votre attestation est disponible dans Mes documents.</Alert>}
      {dettes.length > 0 && (
        <Alert variant="attente">
          {pluriel(dettes.length, "EC non validé l'an dernier est ajouté", "EC non validés l'an dernier sont ajoutés")} à votre inscription (dette).
        </Alert>
      )}

      <Card className="p-6">
        <ListeInfos
          lignes={[
            { libelle: "Niveau", valeur: `ITT${i.niveau}${i.specialite && i.specialite !== "TC" ? ` · ${i.specialite}` : ""}` },
            { libelle: "Classe", valeur: i.classe ?? "Pas encore placé(e)" },
            { libelle: "Groupe de TP", valeur: i.groupe_tp ?? "Pas encore placé(e)" },
            { libelle: "Statut", valeur: <BadgeStatut statut={STATUT_INSCRIPTION[i.statut]} /> },
          ]}
        />
      </Card>

      {semestres.map((s) => (
        <section key={s} className="flex flex-col gap-3">
          <h2 className="text-h3">Semestre {s}</h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {i.ues
              .filter((ue) => ue.semestre === s)
              .map((ue) => (
                <Card key={ue.code} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-h3">UE {ue.code}</h3>
                    {ue.en_dette && <Badge variant="attente">Dette</Badge>}
                  </div>
                  <p className="text-caption text-text-muted">
                    {formaterCredits(ue.credits)} · validée à {formaterSeuil(ue.valide_a)}
                  </p>
                  <ul className="mt-3 flex flex-col gap-1.5 border-t border-border pt-3 text-body-sm">
                    {ue.ecs.map((ec) => (
                      <li key={ec.code} className="flex justify-between gap-3">
                        <span className="text-text">{ec.intitule}</span>
                        <span className="text-text-muted tabular-nums">
                          {ec.code}
                          {ec.en_dette ? " · dette" : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
              ))}
          </div>
        </section>
      ))}

      <FenetreConfirmation
        ouverte={confirmation}
        onFermer={() => {
          confirmer.reset();
          setConfirmation(false);
        }}
        titre="Confirmer mon inscription"
        description={`Année ${i.annee}, ITT${i.niveau} : ${pluriel(i.ues.length, "UE")}${dettes.length ? `, dont ${pluriel(dettes.length, "EC en dette", "EC en dette")}` : ""}. La scolarité validera ensuite votre inscription.`}
        libelleAction="Confirmer mon inscription"
        libelleEnCours="Confirmation…"
        enCours={confirmer.isPending}
        erreur={confirmer.error}
        onConfirmer={() => confirmer.mutate()}
      />
    </div>
  );
}
