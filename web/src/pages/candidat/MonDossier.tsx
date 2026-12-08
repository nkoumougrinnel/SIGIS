import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, FileUp } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { BadgeStatut, Chargement, EnTetePage, ErreurChargement, FenetreConfirmation } from "@/components/commun";
import { ChampTexte } from "@/components/formulaire";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { appelerApi, ErreurApi } from "@/lib/api";
import { formaterDateHeure, formaterTaille, pluriel } from "@/lib/format";
import { AVIS_PIECE, libellePiece, STATUT_CANDIDATURE } from "@/lib/libelles";
import type { MaCandidature, Piece } from "@/lib/types";
import { cn } from "@/lib/utils";

const CLE = ["candidatures", "moi"];

/** F06 · Mon dossier d'admission : identité, pièces, soumission (RG-ADM-01). */
export function MonDossier() {
  const clientRequetes = useQueryClient();
  const dossier = useQuery({ queryKey: CLE, queryFn: () => appelerApi<MaCandidature>("/candidatures/moi/") });
  const [soumission, setSoumission] = useState(false);
  const soumettre = useMutation({
    mutationFn: () => appelerApi<MaCandidature>("/candidatures/moi/soumettre/", { methode: "POST" }),
    onSuccess: (d) => {
      clientRequetes.setQueryData(CLE, d);
      setSoumission(false);
    },
  });

  if (dossier.isPending) return <Chargement texte="Chargement de votre dossier…" />;
  if (dossier.isError) return <ErreurChargement erreur={dossier.error} onReessayer={() => dossier.refetch()} />;
  const d = dossier.data;
  const modifiable = d.statut === "BROUILLON" || d.statut === "COMPLEMENT_DEMANDE";
  const manquantes = d.pieces_attendues.filter((t) => !d.pieces.some((p) => p.type === t));

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Mon dossier"
        surtitre={`Admission ITT1 · ${d.annee}`}
        description="Complétez vos informations, déposez les pièces demandées, puis soumettez votre dossier à la scolarité."
        action={
          modifiable ? (
            <Button disabled={manquantes.length > 0} onClick={() => setSoumission(true)}>
              {d.statut === "COMPLEMENT_DEMANDE" ? "Soumettre de nouveau" : "Soumettre mon dossier"}
            </Button>
          ) : undefined
        }
      />

      <EtatDossier dossier={d} manquantes={manquantes.length} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] xl:items-start">
        <Identite dossier={d} modifiable={modifiable} />
        <Card className="p-6">
          <CardTitle>Pièces du dossier</CardTitle>
          <p className="mt-1 text-body-sm text-text-muted">PDF, JPG ou PNG. Un fichier par pièce ; déposer un nouveau fichier remplace le précédent.</p>
          <ul className="mt-4 flex flex-col gap-3">
            {d.pieces_attendues.map((type) => (
              <LignePiece key={type} type={type} piece={d.pieces.find((p) => p.type === type)} modifiable={modifiable} />
            ))}
          </ul>
        </Card>
      </div>

      <FenetreConfirmation
        ouverte={soumission}
        onFermer={() => {
          soumettre.reset();
          setSoumission(false);
        }}
        titre="Soumettre mon dossier"
        description={`${pluriel(d.pieces.length, "pièce")} déposée${d.pieces.length > 1 ? "s" : ""}. Une fois soumis, le dossier n'est plus modifiable, sauf si la scolarité vous demande un complément.`}
        libelleAction="Soumettre mon dossier"
        libelleEnCours="Envoi…"
        enCours={soumettre.isPending}
        erreur={soumettre.error}
        onConfirmer={() => soumettre.mutate()}
      />
    </div>
  );
}

function EtatDossier({ dossier: d, manquantes }: { dossier: MaCandidature; manquantes: number }) {
  return (
    <Card className="flex flex-wrap items-center gap-3 p-4">
      <span className="text-body-sm text-text-muted">État du dossier :</span>
      <BadgeStatut statut={STATUT_CANDIDATURE[d.statut]} />
      <div className="w-full">
        {d.statut === "BROUILLON" &&
          (manquantes > 0 ? (
            <p className="text-body-sm text-text">{pluriel(manquantes, "pièce reste à déposer", "pièces restent à déposer")} avant de pouvoir soumettre.</p>
          ) : (
            <p className="text-body-sm text-text">Toutes les pièces sont déposées : vous pouvez soumettre votre dossier.</p>
          ))}
        {(d.statut === "SOUMIS" || d.statut === "EN_EXAMEN") && (
          <Alert variant="info">
            Dossier soumis{d.soumise_le ? ` le ${formaterDateHeure(d.soumise_le)}` : ""}. La scolarité l'examine ; vous serez informé(e) ici de sa décision.
          </Alert>
        )}
        {d.statut === "COMPLEMENT_DEMANDE" && (
          <Alert variant="attente">
            <p className="font-semibold">La scolarité demande un complément.</p>
            {d.motif && <p>{d.motif}</p>}
            <p>Remplacez les pièces non conformes, puis soumettez de nouveau.</p>
          </Alert>
        )}
        {d.statut === "VALIDE" && (
          <Alert variant="succes">
            Dossier validé. Votre matricule : <strong className="tabular-nums">{d.matricule}</strong>. Vous pouvez désormais vous connecter avec ce matricule.
          </Alert>
        )}
        {d.statut === "REJETE" && (
          <Alert variant="danger">
            <p className="font-semibold">Dossier rejeté.</p>
            {d.motif && <p>{d.motif}</p>}
          </Alert>
        )}
      </div>
    </Card>
  );
}

function Identite({ dossier: d, modifiable }: { dossier: MaCandidature; modifiable: boolean }) {
  const clientRequetes = useQueryClient();
  const [v, setV] = useState({ nom: d.nom, prenoms: d.prenoms, date_naissance: d.date_naissance ?? "", telephone: d.telephone });
  const [enregistre, setEnregistre] = useState(false);
  const modifier = useMutation({
    mutationFn: () => appelerApi<MaCandidature>("/candidatures/moi/", { methode: "PATCH", corps: v }),
    onSuccess: (r) => {
      clientRequetes.setQueryData(CLE, r);
      setEnregistre(true);
    },
  });
  const erreurs = modifier.error instanceof ErreurApi ? modifier.error.erreurs : {};
  const change = v.nom !== d.nom || v.prenoms !== d.prenoms || v.date_naissance !== (d.date_naissance ?? "") || v.telephone !== d.telephone;

  function soumettre(e: FormEvent) {
    e.preventDefault();
    setEnregistre(false);
    modifier.mutate();
  }
  const maj = (cle: keyof typeof v) => ({
    value: v[cle],
    disabled: !modifiable,
    erreurs: erreurs[cle],
    onChange: (e: { target: { value: string } }) => {
      setEnregistre(false);
      setV({ ...v, [cle]: e.target.value });
    },
  });

  return (
    <Card className="p-6">
      <CardTitle>Identité</CardTitle>
      <form className="mt-4 flex flex-col gap-4" onSubmit={soumettre} noValidate>
        {modifier.error && !(modifier.error instanceof ErreurApi && modifier.error.statut === 400) && <Alert variant="danger">{modifier.error.message}</Alert>}
        <ChampTexte libelle="Nom(s)" {...maj("nom")} />
        <ChampTexte libelle="Prénom(s)" {...maj("prenoms")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <ChampTexte libelle="Date de naissance" type="date" {...maj("date_naissance")} />
          <ChampTexte libelle="Téléphone" type="tel" {...maj("telephone")} />
        </div>
        <ChampTexte libelle="Adresse e-mail" value={d.email} disabled aide="Identifiant de connexion : il ne se modifie pas ici." />
        {modifiable && (
          <div className="flex items-center gap-3">
            <Button type="submit" variant="outline" disabled={!change || modifier.isPending}>
              {modifier.isPending ? "Enregistrement…" : "Enregistrer"}
            </Button>
            {enregistre && <span className="text-body-sm text-text-muted" role="status">Informations enregistrées.</span>}
          </div>
        )}
      </form>
    </Card>
  );
}

function LignePiece({ type, piece, modifiable }: { type: string; piece?: Piece; modifiable: boolean }) {
  const clientRequetes = useQueryClient();
  const champ = useRef<HTMLInputElement>(null);
  const rafraichir = () => clientRequetes.invalidateQueries({ queryKey: CLE });
  const deposer = useMutation({
    mutationFn: async (fichier: File) => {
      // Remplacement : on retire l'ancien fichier puis on dépose le nouveau.
      if (piece) await appelerApi(`/candidatures/moi/pieces/${piece.id}/`, { methode: "DELETE" });
      const corps = new FormData();
      corps.append("type", type);
      corps.append("fichier", fichier);
      return appelerApi<Piece>("/candidatures/moi/pieces/", { methode: "POST", corps });
    },
    onSettled: rafraichir,
  });
  const retirer = useMutation({
    mutationFn: () => appelerApi(`/candidatures/moi/pieces/${piece!.id}/`, { methode: "DELETE" }),
    onSuccess: rafraichir,
  });
  const erreur = deposer.error ?? retirer.error;
  const message = erreur instanceof ErreurApi ? (erreur.erreurs.fichier ?? erreur.erreurs.type)?.join(" ") ?? erreur.message : erreur?.message;
  const nonConforme = piece?.avis === "NON_CONFORME";

  return (
    <li className={cn("flex flex-col gap-2 rounded-md border p-3", nonConforme ? "border-danger" : "border-border")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {piece ? <CircleCheck className="size-5 shrink-0 text-success" aria-hidden /> : <FileUp className="size-5 shrink-0 text-text-muted" aria-hidden />}
          <div className="min-w-0">
            <p className="font-semibold text-ink">{libellePiece(type)}</p>
            <p className="truncate text-caption text-text-muted">
              {piece ? `${piece.nom_original}${piece.taille ? ` · ${formaterTaille(piece.taille)}` : ""}` : "Pas encore déposée"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {piece && <BadgeStatut statut={AVIS_PIECE[piece.avis]} />}
          {modifiable && (
            <>
              <input
                ref={champ}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) deposer.mutate(f);
                  e.target.value = "";
                }}
              />
              <Button variant="outline" size="sm" disabled={deposer.isPending || retirer.isPending} onClick={() => champ.current?.click()}>
                {deposer.isPending ? "Envoi…" : piece ? "Remplacer" : "Déposer"}
              </Button>
              {piece && (
                <Button variant="ghost" size="sm" disabled={deposer.isPending || retirer.isPending} onClick={() => retirer.mutate()}>
                  Retirer
                </Button>
              )}
            </>
          )}
        </div>
      </div>
      {piece?.motif && nonConforme && <p className="text-body-sm text-danger">Motif : {piece.motif}</p>}
      {message && <p className="text-body-sm text-danger" role="alert">{message}</p>}
    </li>
  );
}
