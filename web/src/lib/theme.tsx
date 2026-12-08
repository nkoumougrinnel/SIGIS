import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

/** Choix proposé dans « Mon compte » (design system : Clair, Sombre, Système). */
export type ChoixTheme = "clair" | "sombre" | "systeme";
export type Theme = "clair" | "sombre";

const CLE = "sigis-theme";
const requeteSombre = "(prefers-color-scheme: dark)";

type ContexteTheme = {
  choix: ChoixTheme;
  theme: Theme;
  choisir: (choix: ChoixTheme) => void;
  /** Bouton de la barre du haut : passe au thème opposé à celui affiché. */
  basculer: () => void;
};

const Contexte = createContext<ContexteTheme | null>(null);

function lireChoix(): ChoixTheme {
  const valeur = localStorage.getItem(CLE);
  return valeur === "clair" || valeur === "sombre" ? valeur : "systeme";
}

export function FournisseurTheme({ children }: { children: ReactNode }) {
  const [choix, setChoix] = useState<ChoixTheme>(lireChoix);
  const [systemeSombre, setSystemeSombre] = useState(() => matchMedia(requeteSombre).matches);

  useEffect(() => {
    const media = matchMedia(requeteSombre);
    const ecouter = (e: MediaQueryListEvent) => setSystemeSombre(e.matches);
    media.addEventListener("change", ecouter);
    return () => media.removeEventListener("change", ecouter);
  }, []);

  const theme: Theme = choix === "systeme" ? (systemeSombre ? "sombre" : "clair") : choix;

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "sombre");
  }, [theme]);

  const choisir = useCallback((nouveau: ChoixTheme) => {
    localStorage.setItem(CLE, nouveau);
    setChoix(nouveau);
  }, []);

  const basculer = useCallback(() => choisir(theme === "sombre" ? "clair" : "sombre"), [choisir, theme]);

  const valeur = useMemo(() => ({ choix, theme, choisir, basculer }), [choix, theme, choisir, basculer]);
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export function useTheme() {
  const contexte = useContext(Contexte);
  if (!contexte) throw new Error("useTheme doit être utilisé dans <FournisseurTheme>.");
  return contexte;
}
