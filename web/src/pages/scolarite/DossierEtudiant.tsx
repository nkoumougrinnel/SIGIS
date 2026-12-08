import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, FolderOpen, History } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router";
import { ApercuPiece } from "@/components/ApercuPiece";
import { BadgeStatut, Chargement, EnTetePage, ErreurChargement, EtatVide, FenetreConfirmation, Historique, ListeInfos, Onglets, tableau } from "@/components/commun";
import { ChampTexte } from "@/components/formulaire";
import { Resultats } from "@/components/Resultats";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { appelerApi, ErreurApi } from "@/lib/api";
import { formaterDateHeure, formaterDateLongue, formaterNiveau, formaterNoteOuAbsent } from "@/lib/format";
import { AVIS_PIECE, DECISION, libellePiece, STATUT_INSCRIPTION, TYPE_NOTE } from "@/lib/libelles";
import type { CorrectionNote, DossierEtudiant as Dossier, NoteACorriger, Resultats as DonneesResultats, TypeNote } from "@/lib/types";
import { cn } from "@/lib/utils";

type Onglet = "inscriptions" | "notes" | "pieces" | "historique";

/** F24 · Dossier étudiant : identité, inscriptions, notes, pièces, historique. */
export function DossierEtudiant() {
  const { id } = useParams();
  const dossier = useQuery({ queryKey: ["etudiants", Number(id)], queryFn: () => appelerApi<Dossier>(`/etudiants/${id}/`) });
  const [onglet, setOnglet] = useState<Onglet>("inscriptions");

  if (dossier.isPending) return <Chargement texte="Ouverture du dossier…" />;
  if (dossier.isError) return <ErreurChargement erreur={dossier.error} onReessayer={() => dossier.refetch()} />;
  const d = dossier.data;
  const initiales = `${d.prenoms.charAt(0)}${d.nom.charAt(0)}`;

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage titre={d.nom_complet} filAriane={{ libelle: "Étudiants", chemin: "/etudiants", courant: d.matricule }} />

      <Card className="flex flex-wrap items-center gap-6 p-6">
        <div aria-hidden className="flex size-20 shrink-0 items-center justify-center rounded-full bg-action-subtle font-display text-h2 text-action">
          {initiales}
        </div>
        <div className="min-w-60 flex-1">
          <ListeInfos
            lignes={[
              { libelle: "Matricule", valeur: d.matricule },
              { libelle: "Né(e) le", valeur: formaterDateLongue(d.date_naissance) },
              { libelle: "E-mail", valeur: d.email },
              { libelle: "Téléphone", valeur: d.telephone || "—" },
            ]}
          />
        </div>
        {d.inscription && (
          <div className="flex flex-col gap-2">
            <p className="text-caption text-text-muted">Inscription {d.inscription.annee}</p>
            <p className="font-display text-h3 text-ink">
              {formaterNiveau(d.inscription.niveau)}
              {d.inscription.specialite && d.inscription.specialite !== "TC" ? ` · ${d.inscription.specialite}` : ""}
            </p>
            <BadgeStatut statut={STATUT_INSCRIPTION[d.inscription.statut]} />
          </div>
        )}
        {!d.actif && <Badge variant="danger">Compte désactivé</Badge>}
      </Card>

      <Onglets
        libelle="Dossier étudiant"
        actif={onglet}
        onChange={setOnglet}
        onglets={[
          { valeur: "inscriptions", libelle: "Inscriptions" },
          { valeur: "notes", libelle: "Notes" },
          { valeur: "pieces", libelle: "Pièces" },
          { valeur: "historique", libelle: "Historique" },
        ]}
      />

      {onglet === "inscriptions" && <OngletInscriptions dossier={d} />}
      {onglet === "notes" && <OngletNotes dossier={d} />}
      {onglet === "pieces" && <OngletPieces dossier={d} />}
      {onglet === "historique" && (
        <Card className="p-6">
          {d.historique.length === 0 ? (
            <EtatVide icone={History}>Aucune modification enregistrée.</EtatVide>
          ) : (
            <Historique
              evenements={d.historique.map((h) => ({
                le: formaterDateHeure(h.le),
                auteur: h.par ?? "Système",
                action: `Inscription ${h.action} · ${formaterNiveau(h.niveau)} · ${STATUT_INSCRIPTION[h.statut]?.libelle ?? h.statut}`,
              }))}
            />
          )}
        </Card>
      )}
    </div>
  );
}

function OngletInscriptions({ dossier }: { dossier: Dossier }) {
  return (
    <Card className="overflow-hidden p-0">
      <div className="overflow-x-auto">
        <table className={cn(tableau.table, "min-w-[640px]")}>
          <thead className={tableau.thead}>
            <tr className="border-b border-border">
              <th scope="col" className={tableau.th}>Année</th>
              <th scope="col" className={tableau.th}>Niveau</th>
              <th scope="col" className={tableau.th}>Classe · groupe</th>
              <th scope="col" className={tableau.th}>EC suivis</th>
              <th scope="col" className={tableau.th}>Statut</th>
              <th scope="col" className={tableau.th}>Décision</th>
            </tr>
          </thead>
          <tbody>
            {dossier.inscriptions.map((i) => (
              <tr key={i.id} className={tableau.ligne}>
                <th scope="row" className="px-4 py-2 text-left font-semibold text-ink">{i.annee}</th>
                <td className={tableau.td}>
                  {formaterNiveau(i.niveau)}
                  {i.specialite && i.specialite !== "TC" ? ` · ${i.specialite}` : ""}
                </td>
                <td className={tableau.td}>{[i.classe, i.groupe_tp].filter(Boolean).join(" · ") || "Non placé"}</td>
                <td className={tableau.td}>
                  {i.nb_ecs ?? "—"}
                  {i.nb_ecs_en_dette ? ` dont ${i.nb_ecs_en_dette} en dette` : ""}
                </td>
                <td className={tableau.td}>
                  <BadgeStatut statut={STATUT_INSCRIPTION[i.statut]} />
                </td>
                <td className={tableau.td}>{i.decision ? <BadgeStatut statut={DECISION[i.decision]} /> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/** Notes publiées d'un semestre, avec leur identifiant (pour la correction F12). */
function notesDuSemestre(r: DonneesResultats): NoteACorriger[] {
  return r.ues.flatMap((ue) =>
    ue.ecs.flatMap((ec) =>
      (Object.entries(ec.notes ?? {}) as [TypeNote, { id: number; valeur: number | null; absent: boolean }][]).map(([type, n]) => ({
        id: n.id,
        ec: ec.code,
        intitule: ec.intitule,
        type,
        valeur: n.valeur,
        absent: n.absent,
      })),
    ),
  );
}

function OngletNotes({ dossier }: { dossier: Dossier }) {
  const semestres = dossier.resultats.filter((r) => notesDuSemestre(r).length > 0);
  const [choisi, setChoisi] = useState<number | null>(null);
  const [correction, setCorrection] = useState<NoteACorriger | null>(null);
  if (semestres.length === 0)
    return (
      <Card>
        <EtatVide icone={BookOpen}>Aucune note publiée pour cet étudiant cette année.</EtatVide>
      </Card>
    );
  const resultats = semestres.find((r) => r.semestre === choisi) ?? semestres[0];
  const notes = notesDuSemestre(resultats);

  return (
    <div className="flex flex-col gap-6">
      {semestres.length > 1 && (
        <Onglets
          libelle="Semestre"
          actif={String(resultats.semestre)}
          onChange={(v) => setChoisi(Number(v))}
          onglets={semestres.map((r) => ({ valeur: String(r.semestre), libelle: `Semestre ${r.semestre}` }))}
        />
      )}
      <Resultats resultats={resultats} />

      <Card className="overflow-hidden p-0">
        <div className="p-4">
          <CardTitle>Notes publiées · semestre {resultats.semestre}</CardTitle>
          <p className="text-body-sm text-text-muted">Une note publiée ne se corrige qu'ici, avec un motif ; l'ancienne valeur reste dans l'historique (RG-NOT-06).</p>
        </div>
        <div className="overflow-x-auto">
          <table className={cn(tableau.table, "min-w-[560px]")}>
            <thead className={tableau.thead}>
              <tr className="border-y border-border">
                <th scope="col" className={tableau.th}>EC</th>
                <th scope="col" className={tableau.th}>Composante</th>
                <th scope="col" className={tableau.thNombre}>Note / 20</th>
                <th scope="col" className={tableau.th}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {notes.map((n) => (
                <tr key={n.id} className={tableau.ligne}>
                  <td className={tableau.td}>
                    <span className="tabular-nums">{n.ec}</span> {n.intitule}
                  </td>
                  <td className={tableau.td}>{TYPE_NOTE[n.type]}</td>
                  <td className={tableau.tdNombre}>{formaterNoteOuAbsent(n.valeur, n.absent)}</td>
                  <td className="px-4 py-2 text-right">
                    <Button variant="link" size="inline" onClick={() => setCorrection(n)}>
                      Corriger
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {correction && <FenetreCorrection note={correction} etudiant={dossier.id} onFermer={() => setCorrection(null)} />}
    </div>
  );
}

/** F12 · Correction d'une note publiée, avec motif obligatoire et historique. */
function FenetreCorrection({ note, etudiant, onFermer }: { note: NoteACorriger; etudiant: number; onFermer: () => void }) {
  const clientRequetes = useQueryClient();
  const [valeur, setValeur] = useState(note.absent ? "" : String(note.valeur ?? "").replace(".", ","));
  const [absent, setAbsent] = useState(note.absent);
  const [motif, setMotif] = useState("");
  const historique = useQuery({ queryKey: ["notes", note.id, "historique"], queryFn: () => appelerApi<CorrectionNote[]>(`/notes/${note.id}/historique/`) });

  const corriger = useMutation({
    mutationFn: () =>
      appelerApi<{ note: unknown; correction: CorrectionNote }>(`/notes/${note.id}/corriger/`, {
        methode: "POST",
        corps: { valeur: absent ? null : Number(valeur.replace(",", ".")), absent, motif: motif.trim() },
      }),
    onSuccess: () => {
      clientRequetes.invalidateQueries({ queryKey: ["etudiants", etudiant] });
      clientRequetes.invalidateQueries({ queryKey: ["notes", note.id] });
      onFermer();
    },
  });
  const erreurs = corriger.error instanceof ErreurApi ? corriger.error.erreurs : {};

  return (
    <FenetreConfirmation
      ouverte
      onFermer={onFermer}
      titre={`Corriger la note de ${TYPE_NOTE[note.type]} · ${note.ec}`}
      description={`${note.intitule}. Note publiée actuelle : ${formaterNoteOuAbsent(note.valeur, note.absent)}.`}
      libelleAction="Enregistrer la correction"
      enCours={corriger.isPending}
      desactive={!motif.trim() || (!absent && !valeur.trim())}
      erreur={corriger.error instanceof ErreurApi && corriger.error.statut === 400 ? null : corriger.error}
      onConfirmer={() => corriger.mutate()}
    >
      <div className="grid gap-4 sm:grid-cols-[160px_minmax(0,1fr)] sm:items-end">
        <ChampTexte libelle="Nouvelle note / 20" inputMode="decimal" disabled={absent} value={valeur} onChange={(e) => setValeur(e.target.value)} erreurs={erreurs.valeur} />
        <label className="flex h-control items-center gap-2 text-body-sm text-ink">
          <input type="checkbox" checked={absent} onChange={(e) => setAbsent(e.target.checked)} className="size-4 accent-current" />
          Absent (ABS)
        </label>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="motif-correction">Motif de la correction</Label>
        <textarea
          id="motif-correction"
          rows={3}
          value={motif}
          onChange={(e) => setMotif(e.target.value)}
          aria-invalid={erreurs.motif ? true : undefined}
          className="w-full rounded-sm border border-border bg-surface px-3 py-2 text-body text-ink focus-visible:border-action aria-invalid:border-danger"
        />
        {erreurs.motif?.map((m) => (
          <p key={m} className="text-caption text-danger">{m}</p>
        ))}
      </div>
      {historique.data && historique.data.length > 0 && (
        <div>
          <p className="mb-2 text-label text-ink">Corrections précédentes</p>
          <Historique
            evenements={historique.data.map((h) => ({
              le: formaterDateHeure(h.le),
              auteur: h.auteur,
              action: (
                <>
                  <s className="text-text-muted">{formaterNoteOuAbsent(h.ancienne_valeur, h.ancien_absent)}</s> → {formaterNoteOuAbsent(h.nouvelle_valeur, h.nouvel_absent)}
                </>
              ),
              detail: <p className="text-caption text-text-muted">{h.motif}</p>,
            }))}
          />
        </div>
      )}
    </FenetreConfirmation>
  );
}

function OngletPieces({ dossier }: { dossier: Dossier }) {
  const [ouverte, setOuverte] = useState<number | null>(dossier.pieces[0]?.id ?? null);
  if (dossier.pieces.length === 0)
    return (
      <Card>
        <EtatVide icone={FolderOpen}>Aucune pièce : cet étudiant n'est pas passé par l'admission en ligne (import ou année antérieure).</EtatVide>
      </Card>
    );
  const piece = dossier.pieces.find((p) => p.id === ouverte);
  return (
    <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start">
      <Card className="flex flex-col gap-2 p-4">
        {dossier.pieces.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setOuverte(p.id)}
            aria-pressed={ouverte === p.id}
            className={cn(
              "flex min-h-control cursor-pointer items-center justify-between gap-3 rounded-md border px-3 text-left text-body-sm text-ink",
              ouverte === p.id ? "border-2 border-action" : "border-border hover:bg-neutral-bg",
            )}
          >
            {libellePiece(p.type)}
            <BadgeStatut statut={AVIS_PIECE[p.avis]} />
          </button>
        ))}
      </Card>
      {piece && (
        <Card className="p-6">
          <CardTitle>{libellePiece(piece.type)}</CardTitle>
          {piece.motif && <p className="mt-1 text-body-sm text-text-muted">Motif : {piece.motif}</p>}
          <div className="mt-4">
            <ApercuPiece pieceId={piece.id} nom={libellePiece(piece.type)} />
          </div>
        </Card>
      )}
    </div>
  );
}
