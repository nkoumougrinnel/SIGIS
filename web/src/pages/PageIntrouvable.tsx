import { SearchX } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";

export function PageIntrouvable() {
  return (
    <div className="flex flex-col items-start gap-4">
      <SearchX className="size-8 text-text-muted" aria-hidden />
      <h1>Page introuvable</h1>
      <p className="text-text-muted">Cette adresse ne correspond à aucun écran de SIGIS. Revenez au tableau de bord.</p>
      <Button asChild>
        <Link to="/">Aller au tableau de bord</Link>
      </Button>
    </div>
  );
}
