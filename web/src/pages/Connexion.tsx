import { Moon, Sun } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { ChampTexte } from "@/components/formulaire";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ErreurApi } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

/** F01 · Connexion de tous les rôles. Page sans menu, logo selon le thème (design system, « Logo »). */
export function Connexion() {
  const { connecter } = useSession();
  const { theme, basculer } = useTheme();

  const [identifiant, setIdentifiant] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [erreur, setErreur] = useState<ErreurApi | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function soumettre(evenement: FormEvent) {
    evenement.preventDefault();
    setErreur(null);
    setEnvoi(true);
    try {
      await connecter(identifiant, motDePasse);
      // La redirection est faite par RoutePublique dès que la session est connue.
    } catch (e) {
      setErreur(e instanceof ErreurApi ? e : null);
      setEnvoi(false);
    }
  }

  const libelleTheme = theme === "sombre" ? "Passer au thème clair" : "Passer au thème sombre";

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-8 bg-bg px-4 py-8">
      <Button variant="icon" size="icon" className="absolute top-4 right-4" aria-label={libelleTheme} title={libelleTheme} onClick={basculer}>
        {theme === "sombre" ? <Sun /> : <Moon />}
      </Button>

      <img src={theme === "sombre" ? "/logo-theme-sombre.svg" : "/logo-theme-clair.svg"} alt="SIGIS" className="h-20" />

      <main className="w-full max-w-md rounded-lg border border-border bg-surface p-6 sm:p-8">
        <h1 className="text-h2">Connexion</h1>
        <p className="mt-1 text-body-sm text-text-muted">Personnel, étudiants et candidats de SUP'PTIC.</p>

        <form className="mt-6 flex flex-col gap-4" onSubmit={soumettre} noValidate>
          {erreur && (
            <Alert variant="danger">
              {erreur.statut === 401 ? "Identifiant ou mot de passe incorrect. Vérifiez votre saisie, puis réessayez." : erreur.message}
            </Alert>
          )}

          <ChampTexte
            libelle="E-mail ou matricule"
            name="identifiant"
            autoComplete="username"
            autoFocus
            required
            value={identifiant}
            onChange={(e) => setIdentifiant(e.target.value)}
            erreurs={erreur?.erreurs.identifiant}
          />
          <ChampTexte
            libelle="Mot de passe"
            name="mot_de_passe"
            type="password"
            autoComplete="current-password"
            required
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            erreurs={erreur?.erreurs.mot_de_passe}
          />

          <Button type="submit" className="mt-2 w-full" disabled={envoi}>
            {envoi ? "Connexion…" : "Se connecter"}
          </Button>
        </form>

        <p className="mt-4 text-center text-body-sm text-text-muted">
          Mot de passe oublié ? Adressez-vous à la scolarité ou à l'administrateur.
        </p>
        <p className="mt-2 text-center text-body-sm text-text-muted">
          Admis au concours ?{" "}
          <Link to="/creer-compte" className="text-action underline underline-offset-4 hover:text-action-hover">
            Créer votre compte candidat
          </Link>
        </p>
      </main>
    </div>
  );
}
