import { useState, type FormEvent } from "react";
import { ChampTexte } from "@/components/formulaire";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { appelerApi, ErreurApi } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import { CLE_MOI, useSession, type Moi } from "@/lib/session";
import { useTheme, type ChoixTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

/** F01 · Mon compte (maquette Mon-compte) : mot de passe, informations, apparence. */
export function MonCompte() {
  const { utilisateur } = useSession();
  if (!utilisateur) return null;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1>Mon compte</h1>
        <p className="text-text-muted">Vos informations, votre mot de passe et vos préférences.</p>
      </header>

      {utilisateur.mdp_provisoire && (
        <Alert variant="attente">
          <p className="font-semibold">Votre mot de passe est provisoire.</p>
          <p>Choisissez un nouveau mot de passe pour accéder à SIGIS.</p>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <ChangementMotDePasse />
        <div className="flex flex-col gap-6">
          <MesInformations utilisateur={utilisateur} />
          <Apparence />
        </div>
      </div>
    </div>
  );
}

function ChangementMotDePasse() {
  const clientRequetes = useQueryClient();
  const [actuel, setActuel] = useState("");
  const [nouveau, setNouveau] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [erreurs, setErreurs] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState<{ type: "succes" | "danger"; texte: string } | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function soumettre(evenement: FormEvent) {
    evenement.preventDefault();
    setMessage(null);
    if (nouveau !== confirmation) {
      setErreurs({ confirmation: ["Les deux mots de passe ne sont pas identiques. Saisissez-les à nouveau."] });
      return;
    }
    setErreurs({});
    setEnvoi(true);
    try {
      await appelerApi<void>("/auth/mot-de-passe/", { methode: "POST", corps: { actuel, nouveau } });
      setActuel("");
      setNouveau("");
      setConfirmation("");
      setMessage({ type: "succes", texte: "Votre mot de passe a été modifié." });
      // Le mot de passe n'est plus provisoire : on relit le compte pour débloquer les autres écrans.
      clientRequetes.setQueryData<Moi>(CLE_MOI, (moi) => (moi ? { ...moi, mdp_provisoire: false } : moi));
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === 400) setErreurs(e.erreurs);
      else setMessage({ type: "danger", texte: e instanceof Error ? e.message : "Le mot de passe n'a pas pu être modifié." });
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <Card className="p-6">
      <CardTitle>Changer le mot de passe</CardTitle>
      <form className="mt-4 flex flex-col gap-4" onSubmit={soumettre} noValidate>
        {message && <Alert variant={message.type}>{message.texte}</Alert>}
        <ChampTexte
          libelle="Mot de passe actuel"
          type="password"
          autoComplete="current-password"
          value={actuel}
          onChange={(e) => setActuel(e.target.value)}
          erreurs={erreurs.actuel}
        />
        <ChampTexte
          libelle="Nouveau mot de passe"
          type="password"
          autoComplete="new-password"
          aide="8 caractères au moins."
          value={nouveau}
          onChange={(e) => setNouveau(e.target.value)}
          erreurs={erreurs.nouveau}
        />
        <ChampTexte
          libelle="Confirmer le nouveau mot de passe"
          type="password"
          autoComplete="new-password"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
          erreurs={erreurs.confirmation}
        />
        <Button type="submit" className="self-start" disabled={envoi || !actuel || !nouveau || !confirmation}>
          {envoi ? "Enregistrement…" : "Enregistrer le mot de passe"}
        </Button>
      </form>
    </Card>
  );
}

function MesInformations({ utilisateur }: { utilisateur: Moi }) {
  const lignes = [
    { libelle: "Nom", valeur: utilisateur.nom_complet },
    { libelle: "E-mail", valeur: utilisateur.email },
    { libelle: "Rôle", valeur: utilisateur.role_libelle },
  ];
  return (
    <Card className="p-6">
      <CardTitle>Mes informations</CardTitle>
      <dl className="mt-4 border-t border-border">
        {lignes.map(({ libelle, valeur }) => (
          <div key={libelle} className="flex min-h-row items-center justify-between gap-4 border-b border-border py-2">
            <dt className="text-body-sm text-text-muted">{libelle}</dt>
            <dd className="text-right text-label break-all text-ink">{valeur}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-body-sm text-text-muted">Pour les corriger, adressez-vous à l'administrateur.</p>
    </Card>
  );
}

const options: { valeur: ChoixTheme; libelle: string }[] = [
  { valeur: "clair", libelle: "Clair" },
  { valeur: "sombre", libelle: "Sombre" },
  { valeur: "systeme", libelle: "Système" },
];

function Apparence() {
  const { choix, choisir } = useTheme();
  return (
    <Card className="p-6">
      <CardTitle>Apparence</CardTitle>
      <div role="radiogroup" aria-label="Thème" className="mt-4 grid grid-cols-3 gap-1 rounded-md bg-neutral-bg p-1">
        {options.map(({ valeur, libelle }) => (
          <button
            key={valeur}
            type="button"
            role="radio"
            aria-checked={choix === valeur}
            onClick={() => choisir(valeur)}
            className={cn(
              "h-10 cursor-pointer rounded-sm text-label text-text-muted transition-colors",
              choix === valeur ? "bg-surface text-ink shadow-sm" : "hover:text-ink",
            )}
          >
            {libelle}
          </button>
        ))}
      </div>
      <p className="mt-3 text-body-sm text-text-muted">Le bouton lune de la barre du haut bascule aussi le thème.</p>
    </Card>
  );
}
