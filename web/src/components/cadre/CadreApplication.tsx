import { useState } from "react";
import { Outlet } from "react-router";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { BarreHaut, type UtilisateurConnecte } from "./BarreHaut";
import { MenuLateral } from "./MenuLateral";

type Props = {
  contexte?: string;
  utilisateur: UtilisateurConnecte | null;
  onDeconnexion?: () => void;
};

/**
 * Cadre commun à tous les écrans connectés : menu latéral, barre du haut, contenu.
 * Bureau ≥ 1024 px : menu ouvert ; tablette 640 à 1023 px : icônes seules ;
 * mobile < 640 px : menu masqué, ouvert depuis la barre du haut.
 */
export function CadreApplication({ contexte, utilisateur, onDeconnexion }: Props) {
  const [menuMobileOuvert, setMenuMobileOuvert] = useState(false);

  return (
    <div className="flex h-dvh bg-bg">
      <aside className="hidden shrink-0 border-r border-nav-border sm:block sm:w-18 lg:w-sidebar">
        <MenuLateral compact className="lg:hidden" />
        <MenuLateral className="hidden lg:flex" />
      </aside>

      <Sheet open={menuMobileOuvert} onOpenChange={setMenuMobileOuvert}>
        <SheetContent side="left" className="w-sidebar border-nav-border bg-nav-bg p-0 text-nav-text-active">
          <SheetTitle className="sr-only">Menu principal</SheetTitle>
          <SheetDescription className="sr-only">Accès aux écrans de SIGIS</SheetDescription>
          <MenuLateral onNaviguer={() => setMenuMobileOuvert(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <BarreHaut
          contexte={contexte}
          utilisateur={utilisateur}
          onDeconnexion={onDeconnexion}
          onOuvrirMenu={() => setMenuMobileOuvert(true)}
        />
        <main className="flex-1 overflow-y-auto">
          <div className="w-full max-w-content p-4 sm:p-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
