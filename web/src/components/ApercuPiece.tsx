import { useQuery } from "@tanstack/react-query";
import { Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Chargement } from "@/components/commun";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { telechargerFichier } from "@/lib/api";

/**
 * Aperçu d'une pièce (design system, « Aperçu de pièce ») : cadre neutral-bg,
 * zoom et plein écran. Le fichier est lu avec le jeton (GET /pieces/{id}/fichier/).
 */
export function ApercuPiece({ pieceId, nom }: { pieceId: number; nom: string }) {
  const cadre = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const fichier = useQuery({
    queryKey: ["pieces", pieceId, "fichier"],
    queryFn: () => telechargerFichier(`/pieces/${pieceId}/fichier/`),
    staleTime: Infinity,
  });
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!fichier.data) return;
    const adresse = URL.createObjectURL(fichier.data);
    setUrl(adresse);
    setZoom(1);
    return () => URL.revokeObjectURL(adresse);
  }, [fichier.data]);

  const image = fichier.data?.type.startsWith("image/");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-end gap-2">
        {image && (
          <>
            <Button variant="icon" size="icon" aria-label="Réduire" disabled={zoom <= 0.5} onClick={() => setZoom((z) => z - 0.25)}>
              <Minus />
            </Button>
            <Button variant="icon" size="icon" aria-label="Agrandir" disabled={zoom >= 3} onClick={() => setZoom((z) => z + 0.25)}>
              <Plus />
            </Button>
          </>
        )}
        <Button variant="outline" size="sm" disabled={!url} onClick={() => cadre.current?.requestFullscreen?.()}>
          Plein écran
        </Button>
      </div>
      <div ref={cadre} className="flex h-80 items-center justify-center overflow-auto rounded-md bg-neutral-bg">
        {fichier.isPending && <Chargement texte="Ouverture de la pièce…" />}
        {fichier.isError && (
          <div className="p-4">
            <Alert variant="danger">{fichier.error.message}</Alert>
          </div>
        )}
        {url && image && <img src={url} alt={nom} className="max-h-full origin-center transition-transform" style={{ transform: `scale(${zoom})` }} />}
        {url && !image && <iframe src={url} title={nom} className="size-full border-0" />}
      </div>
    </div>
  );
}
