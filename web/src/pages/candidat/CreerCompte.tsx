import { useQuery } from "@tanstack/react-query";
import { Moon, Sun } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { ChampTexte } from "@/components/formulaire";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { appelerApi, ErreurApi } from "@/lib/api";
import { formaterDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";
import type { VaguePublique } from "@/lib/types";

const ETAPES = [
  { titre: "Créer votre compte", detail: "Avec le code d'accès remis par la scolarité." },
  { titre: "Déposer votre dossier", detail: "Pièce d'identité, acte de naissance, diplôme, photo." },
  { titre: "Suivre la décision", detail: "La scolarité valide votre dossier et vous recevez votre matricule." },
];

/** F06 · Création du compte candidat avec le code d'accès (maquette Candidat-compte, RG-ADM-07). */
export function CreerCompte() {
  const { ouvrirSession } = useSession();
  const { theme, basculer } = useTheme();
  const vague = useQuery({ queryKey: ["admission", "vague"], queryFn: () => appelerApi<VaguePublique>("/admission/vague/") });
  const [v, setV] = useState({ code_acces: "", nom: "", prenoms: "", date_naissance: "", telephone: "", email: "", mot_de_passe: "", confirmation: "" });
  const [erreur, setErreur] = useState<Error | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const differents = v.confirmation !== "" && v.confirmation !== v.mot_de_passe;
  const erreurs = erreur instanceof ErreurApi ? erreur.erreurs : {};
  const champ = (cle: keyof typeof v) => ({ value: v[cle], onChange: (e: { target: { value: string } }) => setV({ ...v, [cle]: e.target.value }), erreurs: erreurs[cle] });

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (differents) return;
    setErreur(null);
    setEnvoi(true);
    try {
      const { confirmation: _ignore, ...corps } = v;
      void _ignore;
      const jetons = await appelerApi<{ access: string; refresh: string }>("/admission/comptes/", { methode: "POST", corps: { ...corps, code_acces: corps.code_acces.trim() } });
      await ouvrirSession(jetons);
      // RoutePublique redirige vers l'espace candidat dès que la session est connue.
    } catch (err) {
      setErreur(err instanceof Error ? err : null);
      setEnvoi(false);
    }
  }

  const libelleTheme = theme === "sombre" ? "Passer au thème clair" : "Passer au thème sombre";
  const fermee = vague.data && !vague.data.ouverte;
  const champsConnus = ["code_acces", "nom", "prenoms", "date_naissance", "telephone", "email", "mot_de_passe"];
  const erreurGenerale =
    erreur && (!(erreur instanceof ErreurApi) || Object.keys(erreurs).every((c) => !champsConnus.includes(c)) || erreurs.code_acces) ? erreur.message : null;

  return (
    <div className="relative min-h-dvh bg-bg px-4 py-8">
      <Button variant="icon" size="icon" className="absolute top-4 right-4" aria-label={libelleTheme} title={libelleTheme} onClick={basculer}>
        {theme === "sombre" ? <Sun /> : <Moon />}
      </Button>
      <div className="mx-auto grid max-w-content gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-start lg:pt-8">
        <section className="flex flex-col gap-6">
          <img src={theme === "sombre" ? "/logo-theme-sombre.svg" : "/logo-theme-clair.svg"} alt="SIGIS" className="h-16 self-start" />
          <div>
            <p className="text-label text-action">Admission en ITT1{vague.data?.annee ? ` · ${vague.data.annee}` : ""}</p>
            <h1 className="mt-1 text-h1">Vous avez été admis au concours de SUP'PTIC.</h1>
            <p className="mt-2 text-body text-text-muted">Constituez votre dossier en ligne.</p>
          </div>
          <ol className="flex flex-col gap-4">
            {ETAPES.map((e, i) => (
              <li key={e.titre} className="flex gap-4">
                <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-action-subtle font-semibold text-action">
                  {i + 1}
                </span>
                <div>
                  <p className="font-semibold text-ink">{e.titre}</p>
                  <p className="text-body-sm text-text-muted">{e.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <main className="rounded-lg border border-border bg-surface p-6 sm:p-8">
          <h2 className="text-h2">Créer votre compte</h2>
          {vague.data?.ouverte && vague.data.fin && <p className="mt-1 text-body-sm text-text-muted">Admission ouverte jusqu'au {formaterDate(vague.data.fin)}.</p>}
          {fermee && (
            <Alert variant="attente" className="mt-4">
              L'admission n'est pas ouverte en ce moment. Renseignez-vous auprès de la scolarité.
            </Alert>
          )}
          <form className="mt-6 flex flex-col gap-4" onSubmit={soumettre} noValidate>
            {erreurGenerale && <Alert variant="danger">{erreurGenerale}</Alert>}
            <ChampTexte libelle="Code d'accès" aide="Le code vous est remis en main propre par la scolarité." autoComplete="off" required {...champ("code_acces")} erreurs={undefined} />
            <div className="grid gap-4 sm:grid-cols-2">
              <ChampTexte libelle="Nom(s)" autoComplete="family-name" required {...champ("nom")} />
              <ChampTexte libelle="Prénom(s)" autoComplete="given-name" required {...champ("prenoms")} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <ChampTexte libelle="Date de naissance" type="date" required {...champ("date_naissance")} />
              <ChampTexte libelle="Téléphone" type="tel" autoComplete="tel" required {...champ("telephone")} />
            </div>
            <ChampTexte libelle="Adresse e-mail" type="email" autoComplete="email" required {...champ("email")} />
            <ChampTexte libelle="Mot de passe" type="password" autoComplete="new-password" aide="8 caractères au moins." required {...champ("mot_de_passe")} />
            <ChampTexte
              libelle="Confirmer le mot de passe"
              type="password"
              autoComplete="new-password"
              required
              value={v.confirmation}
              onChange={(e) => setV({ ...v, confirmation: e.target.value })}
              erreurs={differents ? ["Les deux mots de passe sont différents."] : undefined}
            />
            <Button type="submit" className="mt-2 w-full" disabled={envoi || differents || Boolean(fermee)}>
              {envoi ? "Création du compte…" : "Créer mon compte"}
            </Button>
          </form>
          <p className="mt-4 text-center text-body-sm text-text-muted">
            Vous avez déjà un compte ?{" "}
            <Link to="/connexion" className="text-action underline underline-offset-4 hover:text-action-hover">
              Se connecter
            </Link>
          </p>
        </main>
      </div>
    </div>
  );
}
