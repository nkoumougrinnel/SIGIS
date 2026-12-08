import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, FileCheck2, FolderOpen } from "lucide-react";
import { useEffect, useState } from "react";
import { ApercuPiece } from "@/components/ApercuPiece";
import { BadgeStatut, Chargement, EnTetePage, ErreurChargement, EtatVide, FenetreConfirmation, Historique, Onglets, Pagination, TAILLE_PAGE } from "@/components/commun";
import { ChampTexte } from "@/components/formulaire";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { appelerApi, ErreurApi, toutesLesPages, type Page } from "@/lib/api";
import { formaterDateHeure, formaterDateLongue, formaterJourMois, formaterTaille } from "@/lib/format";
import { AVIS_PIECE, EVENEMENT_CANDIDATURE, libellePiece, STATUT_CANDIDATURE } from "@/lib/libelles";
import type { AvisPiece, Candidature, CandidatureResume, Piece, ResultatValidation, StatutCandidature } from "@/lib/types";
import { cn } from "@/lib/utils";

type Onglet = "A_EXAMINER" | "COMPLEMENT_DEMANDE" | "VALIDE" | "REJETE";
/** « À examiner » regroupe les dossiers soumis et ceux en cours d'examen (maquette Examen-dossiers). */
const STATUTS: Record<Onglet, StatutCandidature[]> = {
  A_EXAMINER: ["EN_EXAMEN", "SOUMIS"],
  COMPLEMENT_DEMANDE: ["COMPLEMENT_DEMANDE"],
  VALIDE: ["VALIDE"],
  REJETE: ["REJETE"],
};
const LIBELLES: Record<Onglet, string> = { A_EXAMINER: "À examiner", COMPLEMENT_DEMANDE: "Complément demandé", VALIDE: "Validés", REJETE: "Rejetés" };

/** Liste d'un onglet : l'API ne filtre que sur un statut, « À examiner » réunit donc deux listes. */
function useListe(onglet: Onglet, recherche: string, page: number) {
  return useQuery({
    queryKey: ["candidatures", "liste", onglet, recherche, page],
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<{ count: number; results: CandidatureResume[] }> => {
      const q = recherche ? `&q=${encodeURIComponent(recherche)}` : "";
      if (onglet === "A_EXAMINER") {
        const listes = await Promise.all(STATUTS.A_EXAMINER.map((s) => toutesLesPages<CandidatureResume>(`/candidatures/?statut=${s}${q}`)));
        const toutes = listes.flat();
        return { count: toutes.length, results: toutes.slice((page - 1) * TAILLE_PAGE, page * TAILLE_PAGE) };
      }
      return appelerApi<Page<CandidatureResume>>(`/candidatures/?statut=${onglet}&page=${page}${q}`);
    },
  });
}

function useCompteur(onglet: Onglet) {
  return useQuery({
    queryKey: ["candidatures", "compteur", onglet],
    queryFn: async () => {
      const pages = await Promise.all(STATUTS[onglet].map((s) => appelerApi<Page<CandidatureResume>>(`/candidatures/?statut=${s}`)));
      return pages.reduce((n, p) => n + p.count, 0);
    },
  });
}

/** F07, F08 · Examen des dossiers d'admission (maquette Examen-dossiers). */
export function Dossiers() {
  const [onglet, setOnglet] = useState<Onglet>("A_EXAMINER");
  const [recherche, setRecherche] = useState("");
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState<number | null>(null);
  const liste = useListe(onglet, recherche.trim(), page);
  const compteurs = {
    A_EXAMINER: useCompteur("A_EXAMINER").data,
    COMPLEMENT_DEMANDE: useCompteur("COMPLEMENT_DEMANDE").data,
    VALIDE: useCompteur("VALIDE").data,
    REJETE: useCompteur("REJETE").data,
  };

  // Premier dossier de la liste ouvert par défaut.
  const premier = liste.data?.results[0]?.id ?? null;
  const ouvert = selection ?? premier;

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Dossiers d'admission"
        action={
          <div className="w-72 max-w-full">
            <ChampTexte
              libelle="Rechercher un candidat"
              type="search"
              placeholder="Nom ou prénom"
              value={recherche}
              onChange={(e) => {
                setRecherche(e.target.value);
                setPage(1);
                setSelection(null);
              }}
            />
          </div>
        }
      />

      <Onglets
        libelle="Statut des dossiers"
        actif={onglet}
        onChange={(o) => {
          setOnglet(o);
          setPage(1);
          setSelection(null);
        }}
        onglets={(Object.keys(LIBELLES) as Onglet[]).map((o) => ({ valeur: o, libelle: `${LIBELLES[o]}${compteurs[o] !== undefined ? ` · ${compteurs[o]}` : ""}` }))}
      />

      <div className="grid gap-6 xl:grid-cols-[296px_minmax(0,1fr)_minmax(0,1.1fr)] xl:items-start">
        <Card className="overflow-hidden p-0">
          {liste.isError ? (
            <ErreurChargement erreur={liste.error} onReessayer={() => liste.refetch()} />
          ) : liste.isPending ? (
            <Chargement texte="Chargement des dossiers…" />
          ) : liste.data.count === 0 ? (
            <EtatVide icone={FolderOpen}>{recherche.trim() ? `Aucun dossier ne correspond à « ${recherche.trim()} ».` : `Aucun dossier dans « ${LIBELLES[onglet]} ».`}</EtatVide>
          ) : (
            <>
              <p className="border-b border-border px-4 py-3 text-label text-ink">
                {liste.data.count} {liste.data.count > 1 ? "dossiers" : "dossier"}
                {onglet === "A_EXAMINER" ? " à examiner" : ""}
              </p>
              <ul>
                {liste.data.results.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setSelection(c.id)}
                      aria-current={ouvert === c.id ? "true" : undefined}
                      className={cn(
                        "flex w-full cursor-pointer items-start justify-between gap-3 border-b border-border px-4 py-3 text-left transition-colors",
                        ouvert === c.id ? "bg-action-subtle shadow-[inset_3px_0_0_var(--action)]" : "hover:bg-neutral-bg",
                      )}
                    >
                      <span className="min-w-0">
                        <span className="block text-label text-ink">{c.nom_complet}</span>
                        <span className="text-caption text-text-muted">
                          {c.soumise_le ? `${formaterJourMois(c.soumise_le)} · ` : ""}
                          {c.nb_pieces} / {c.nb_attendues} pièces
                        </span>
                      </span>
                      <BadgeStatut statut={STATUT_CANDIDATURE[c.statut]} />
                    </button>
                  </li>
                ))}
              </ul>
              <Pagination page={page} total={liste.data.count} onPage={setPage} className="border-t-0" />
            </>
          )}
        </Card>

        {ouvert !== null ? (
          <DetailDossier key={ouvert} id={ouvert} />
        ) : (
          <Card className="xl:col-span-2">
            <EtatVide icone={FileCheck2}>Choisissez un dossier dans la liste pour l'examiner.</EtatVide>
          </Card>
        )}
      </div>
    </div>
  );
}

function DetailDossier({ id }: { id: number }) {
  const clientRequetes = useQueryClient();
  const dossier = useQuery({ queryKey: ["candidatures", id], queryFn: () => appelerApi<Candidature>(`/candidatures/${id}/`) });
  const [pieceId, setPieceId] = useState<number | null>(null);
  const [fenetre, setFenetre] = useState<"rejet" | "complement" | "validation" | null>(null);
  const [validation, setValidation] = useState<ResultatValidation | null>(null);

  const rafraichir = (donnees?: Candidature) => {
    if (donnees) clientRequetes.setQueryData(["candidatures", id], donnees);
    clientRequetes.invalidateQueries({ queryKey: ["candidatures", "liste"] });
    clientRequetes.invalidateQueries({ queryKey: ["candidatures", "compteur"] });
  };

  const examiner = useMutation({
    mutationFn: () => appelerApi<Candidature>(`/candidatures/${id}/examiner/`, { methode: "POST" }),
    onSuccess: rafraichir,
  });

  if (dossier.isPending) return <Card className="xl:col-span-2"><Chargement texte="Ouverture du dossier…" /></Card>;
  if (dossier.isError) return <Card className="xl:col-span-2"><ErreurChargement erreur={dossier.error} onReessayer={() => dossier.refetch()} /></Card>;

  const d = dossier.data;
  const enExamen = d.statut === "EN_EXAMEN";
  // RG-ADM-04 : « Valider » seulement si toutes les pièces obligatoires sont conformes.
  const toutesConformes = d.pieces_attendues.every((type) => d.pieces.find((p) => p.type === type)?.avis === "CONFORME");
  const piece = d.pieces.find((p) => p.id === pieceId) ?? d.pieces[0] ?? null;
  const nonConformes = d.pieces.filter((p) => p.avis === "NON_CONFORME");

  return (
    <>
      <Card className="p-6">
        <h2 className="text-h3">{d.nom_complet}</h2>
        <p className="mt-1 text-body-sm text-text-muted">
          Né(e) le {formaterDateLongue(d.date_naissance)} · admission ITT1 · {d.annee}
        </p>
        <div className="mt-2">
          <BadgeStatut statut={STATUT_CANDIDATURE[d.statut]} />
        </div>

        {d.motif && (d.statut === "COMPLEMENT_DEMANDE" || d.statut === "REJETE") && (
          <Alert variant={d.statut === "REJETE" ? "danger" : "attente"} className="mt-4">
            <p className="font-semibold">Motif communiqué au candidat</p>
            <p>{d.motif}</p>
          </Alert>
        )}
        {d.statut === "VALIDE" && d.matricule && (
          <Alert variant="succes" className="mt-4">
            Dossier validé : matricule <strong>{d.matricule}</strong>, inscription en ITT1 proposée.
          </Alert>
        )}

        <h3 className="mt-6 text-label text-ink">Pièces · cliquez pour les ouvrir</h3>
        <ul className="mt-2 flex flex-col gap-2">
          {d.pieces_attendues.map((type) => {
            const p = d.pieces.find((x) => x.type === type);
            if (!p)
              return (
                <li key={type} className="flex min-h-control items-center justify-between gap-3 rounded-md border border-dashed border-border px-3 text-body-sm text-text-muted">
                  {libellePiece(type)}
                  <span className="text-caption">Non déposée</span>
                </li>
              );
            return (
              <li key={type}>
                <button
                  type="button"
                  onClick={() => setPieceId(p.id)}
                  aria-pressed={piece?.id === p.id}
                  className={cn(
                    "flex min-h-control w-full cursor-pointer items-center justify-between gap-3 rounded-md border px-3 text-left text-body-sm text-ink transition-colors",
                    piece?.id === p.id ? "border-2 border-action" : "border-border hover:bg-neutral-bg",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <Eye className="size-4 text-text-muted" aria-hidden />
                    {libellePiece(type)}
                  </span>
                  <BadgeStatut statut={AVIS_PIECE[p.avis]} />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="mt-6 border-t border-border pt-4">
          <Historique
            evenements={d.historique.map((h) => ({ le: formaterDateHeure(h.le), auteur: h.par ?? "Système", action: EVENEMENT_CANDIDATURE[h.statut] }))}
          />
        </div>

        {examiner.error && <Alert variant="danger" className="mt-4">{examiner.error.message}</Alert>}
        {d.statut === "SOUMIS" && (
          <div className="mt-6">
            <Button disabled={examiner.isPending} onClick={() => examiner.mutate()}>
              {examiner.isPending ? "Ouverture…" : "Commencer l'examen"}
            </Button>
            <p className="mt-2 text-body-sm text-text-muted">L'examen permet de donner un avis sur chaque pièce, puis de valider, rejeter ou demander un complément.</p>
          </div>
        )}
        {enExamen && (
          <div className="mt-6 flex flex-col gap-3">
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => setFenetre("complement")}>
                Demander un complément
              </Button>
              <Button variant="outline" className="border-danger text-danger hover:bg-danger-bg" onClick={() => setFenetre("rejet")}>
                Rejeter
              </Button>
            </div>
            <Button className="self-start" disabled={!toutesConformes} onClick={() => setFenetre("validation")}>
              Valider le dossier
            </Button>
            <p className="text-body-sm text-text-muted">
              « Valider » s'active quand les {d.pieces_attendues.length} pièces sont conformes (RG-ADM-04). « Demander un complément » renvoie au candidat les motifs des
              pièces non conformes.
            </p>
          </div>
        )}
      </Card>

      <Card className="p-6">
        {piece ? (
          <AvisPieceCarte key={piece.id} candidature={d} piece={piece} onChanger={setPieceId} onEnregistre={rafraichir} />
        ) : (
          <EtatVide icone={FolderOpen}>Aucune pièce déposée dans ce dossier.</EtatVide>
        )}
      </Card>

      <FenetreMotif
        ouverte={fenetre === "rejet" || fenetre === "complement"}
        type={fenetre === "rejet" ? "rejet" : "complement"}
        candidature={d}
        motifPropose={nonConformes.map((p) => `${libellePiece(p.type)} : ${p.motif}`).join("\n")}
        onFermer={() => setFenetre(null)}
        onFait={rafraichir}
      />
      <FenetreValidation
        ouverte={fenetre === "validation"}
        candidature={d}
        onFermer={() => setFenetre(null)}
        onValide={(resultat) => {
          setFenetre(null);
          setValidation(resultat);
          dossier.refetch();
          rafraichir();
        }}
      />
      <Dialog open={validation !== null} onOpenChange={(o) => !o && setValidation(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Dossier validé</DialogTitle>
            <DialogDescription>
              La fiche étudiant de {validation?.etudiant.nom} {validation?.etudiant.prenoms} est créée, avec une inscription proposée en ITT{validation?.inscription.niveau}.
            </DialogDescription>
          </DialogHeader>
          <p className="text-body-sm text-text-muted">Matricule attribué</p>
          <output className="flex h-control items-center rounded-sm bg-neutral-bg px-4 font-display text-h2 text-ink tabular-nums">{validation?.etudiant.matricule}</output>
          <DialogFooter>
            <Button onClick={() => setValidation(null)}>Terminé</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function AvisPieceCarte({
  candidature,
  piece,
  onChanger,
  onEnregistre,
}: {
  candidature: Candidature;
  piece: Piece;
  onChanger: (id: number) => void;
  onEnregistre: (d?: Candidature) => void;
}) {
  const clientRequetes = useQueryClient();
  const [avis, setAvis] = useState<AvisPiece>(piece.avis);
  const [motif, setMotif] = useState(piece.motif);
  useEffect(() => {
    setAvis(piece.avis);
    setMotif(piece.motif);
  }, [piece.avis, piece.motif]);

  const enExamen = candidature.statut === "EN_EXAMEN";
  const indice = candidature.pieces.findIndex((p) => p.id === piece.id);
  const precedente = candidature.pieces[indice - 1];
  const suivante = candidature.pieces[indice + 1];

  const enregistrer = useMutation({
    mutationFn: () => appelerApi<Piece>(`/candidatures/${candidature.id}/pieces/${piece.id}/`, { methode: "PATCH", corps: { avis, motif: avis === "NON_CONFORME" ? motif.trim() : "" } }),
    onSuccess: (p) => {
      clientRequetes.setQueryData<Candidature>(["candidatures", candidature.id], (d) => (d ? { ...d, pieces: d.pieces.map((x) => (x.id === p.id ? p : x)) } : d));
      onEnregistre();
      if (suivante) onChanger(suivante.id);
    },
  });
  const erreurs = enregistrer.error instanceof ErreurApi ? enregistrer.error.erreurs : {};

  return (
    <div className="flex flex-col gap-4">
      <div>
        <CardTitle>{libellePiece(piece.type)}</CardTitle>
        <p className="text-caption text-text-muted">
          {piece.nom_original}
          {piece.taille ? ` · ${formaterTaille(piece.taille)}` : ""}
        </p>
      </div>
      <ApercuPiece pieceId={piece.id} nom={libellePiece(piece.type)} />

      <fieldset disabled={!enExamen} className="flex flex-col gap-3 disabled:opacity-40">
        <legend className="mb-2 text-label text-ink">Votre avis sur cette pièce</legend>
        <div role="radiogroup" className="grid grid-cols-2 gap-3">
          {(["CONFORME", "NON_CONFORME"] as const).map((valeur) => (
            <label
              key={valeur}
              className={cn(
                "flex h-control cursor-pointer items-center gap-2 rounded-md border px-3 text-body-sm",
                avis === valeur ? (valeur === "CONFORME" ? "border-2 border-success text-success" : "border-2 border-danger text-danger") : "border-border text-ink",
              )}
            >
              <input type="radio" name={`avis-${piece.id}`} className="accent-current" checked={avis === valeur} onChange={() => setAvis(valeur)} />
              {AVIS_PIECE[valeur].libelle}
            </label>
          ))}
        </div>
        {avis === "NON_CONFORME" && (
          <ChampTexte libelle="Motif, visible par le candidat" value={motif} onChange={(e) => setMotif(e.target.value)} erreurs={erreurs.motif} />
        )}
      </fieldset>
      {!enExamen && <p className="text-body-sm text-text-muted">Les avis se donnent pendant l'examen du dossier.</p>}
      {enregistrer.error && !(enregistrer.error instanceof ErreurApi && enregistrer.error.statut === 400) && <Alert variant="danger">{enregistrer.error.message}</Alert>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-4">
          {precedente && (
            <Button variant="link" size="inline" onClick={() => onChanger(precedente.id)}>
              ‹ Pièce précédente
            </Button>
          )}
          {suivante && (
            <Button variant="link" size="inline" onClick={() => onChanger(suivante.id)}>
              Pièce suivante ›
            </Button>
          )}
        </div>
        <Button disabled={!enExamen || enregistrer.isPending || avis === "A_VERIFIER"} onClick={() => enregistrer.mutate()}>
          {enregistrer.isPending ? "Enregistrement…" : "Enregistrer l'avis"}
        </Button>
      </div>
    </div>
  );
}

function FenetreMotif({
  ouverte,
  type,
  candidature,
  motifPropose,
  onFermer,
  onFait,
}: {
  ouverte: boolean;
  type: "rejet" | "complement";
  candidature: Candidature;
  motifPropose: string;
  onFermer: () => void;
  onFait: (d: Candidature) => void;
}) {
  const [motif, setMotif] = useState("");
  useEffect(() => {
    if (ouverte) setMotif(type === "complement" ? motifPropose : "");
  }, [ouverte, type, motifPropose]);
  const action = useMutation({
    mutationFn: () =>
      appelerApi<Candidature>(`/candidatures/${candidature.id}/${type === "rejet" ? "rejeter" : "demander-complement"}/`, { methode: "POST", corps: { motif: motif.trim() } }),
    onSuccess: (d) => {
      onFait(d);
      fermer();
    },
  });
  function fermer() {
    action.reset();
    onFermer();
  }
  const erreurs = action.error instanceof ErreurApi ? action.error.erreurs : {};
  return (
    <FenetreConfirmation
      ouverte={ouverte}
      onFermer={fermer}
      titre={type === "rejet" ? `Rejeter le dossier de ${candidature.nom_complet}` : "Demander un complément"}
      description={
        type === "rejet"
          ? "Le rejet est définitif. Le motif sera visible par le candidat (RG-ADM-03)."
          : "Le dossier repasse au candidat, qui pourra remplacer ses pièces puis le soumettre de nouveau. Le motif lui sera visible."
      }
      libelleAction={type === "rejet" ? "Rejeter le dossier" : "Demander le complément"}
      libelleEnCours="Envoi…"
      danger={type === "rejet"}
      desactive={!motif.trim()}
      enCours={action.isPending}
      erreur={action.error instanceof ErreurApi && action.error.statut === 400 ? null : action.error}
      onConfirmer={() => action.mutate()}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="motif-dossier">Motif, visible par le candidat</Label>
        <textarea
          id="motif-dossier"
          rows={4}
          value={motif}
          onChange={(e) => setMotif(e.target.value)}
          aria-invalid={erreurs.motif ? true : undefined}
          className="w-full rounded-sm border border-border bg-surface px-3 py-2 text-body text-ink focus-visible:border-action aria-invalid:border-danger"
        />
        {erreurs.motif?.map((m) => (
          <p key={m} className="text-caption text-danger">{m}</p>
        ))}
      </div>
    </FenetreConfirmation>
  );
}

function FenetreValidation({
  ouverte,
  candidature,
  onFermer,
  onValide,
}: {
  ouverte: boolean;
  candidature: Candidature;
  onFermer: () => void;
  onValide: (r: ResultatValidation) => void;
}) {
  const valider = useMutation({
    mutationFn: () => appelerApi<ResultatValidation>(`/candidatures/${candidature.id}/valider/`, { methode: "POST" }),
    onSuccess: onValide,
  });
  return (
    <FenetreConfirmation
      ouverte={ouverte}
      onFermer={() => {
        valider.reset();
        onFermer();
      }}
      titre={`Valider le dossier de ${candidature.nom_complet}`}
      description="La validation crée la fiche étudiant, un matricule définitif et l'inscription proposée en ITT1 (RG-ADM-05). Elle ne peut pas être annulée."
      libelleAction="Valider le dossier"
      libelleEnCours="Validation…"
      enCours={valider.isPending}
      erreur={valider.error}
      onConfirmer={() => valider.mutate()}
    />
  );
}
