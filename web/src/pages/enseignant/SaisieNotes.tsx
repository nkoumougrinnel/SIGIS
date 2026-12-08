import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Lock, UsersRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { Chargement, EnTetePage, ErreurChargement, EtatVide, FenetreConfirmation, Onglets, Pagination, TAILLE_PAGE } from "@/components/commun";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CarteChiffre } from "@/components/ui/card";
import { appelerApi, ErreurApi } from "@/lib/api";
import { formaterDate, formaterDateHeure, formaterNote, formaterNoteOuAbsent, formaterPonderation, formaterSeuil } from "@/lib/format";
import { INTERVENTION, TYPE_NOTE } from "@/lib/libelles";
import type { EnregistrementNotes, FeuilleSaisie, LigneSaisie, MonAffectation, TypeNote } from "@/lib/types";
import { cn } from "@/lib/utils";
import { composanteAOuvrir, useMesAffectations } from "./MesAffectations";

/** Saisie d'une cellule : texte libre (« 13,75 », « ABS », vide). */
type Cellule = { texte: string };

/** Lecture d'une saisie selon RG-NOT-01 : de 0 à 20, deux décimales au plus, ABS distinct de 0. */
function lire(texte: string): { valeur: number | null; absent: boolean; erreur?: string } {
  const t = texte.trim();
  if (!t) return { valeur: null, absent: false };
  if (t.toUpperCase() === "ABS") return { valeur: null, absent: true };
  if (!/^\d+([.,]\d+)?$/.test(t)) return { valeur: null, absent: false, erreur: "Saisissez une note entre 0 et 20, ou ABS." };
  const valeur = Number(t.replace(",", "."));
  if (valeur < 0 || valeur > 20) return { valeur, absent: false, erreur: "La note doit être comprise entre 0 et 20." };
  if (!/^\d+([.,]\d{1,2})?$/.test(t)) return { valeur, absent: false, erreur: "La note a au plus deux décimales." };
  return { valeur, absent: false };
}

const versTexte = (l: LigneSaisie) => (l.absent ? "ABS" : l.valeur === null ? "" : formaterNote(l.valeur));

/** F10, F11, F21 · Saisie des notes d'une composante (maquette Enseignant-saisie). */
export function SaisieNotes() {
  const { id } = useParams();
  const [recherche, setRecherche] = useSearchParams();
  const affectations = useMesAffectations();
  const affectation = affectations.data?.find((a) => a.id === Number(id));

  if (affectations.isPending) return <Chargement texte="Chargement de l'affectation…" />;
  if (affectations.isError) return <ErreurChargement erreur={affectations.error} onReessayer={() => affectations.refetch()} />;
  if (!affectation)
    return (
      <EtatVide icone={Lock}>
        Cette affectation n'est pas la vôtre ou n'existe plus. Revenez à <a href="/mes-affectations" className="text-action underline">Mes affectations</a>.
      </EtatVide>
    );

  // RG-NOT-07 : le serveur ajoute RATTRAPAGE au titulaire quand des étudiants sont éligibles.
  const onglets = Object.keys(affectation.composantes) as TypeNote[];
  const typeDemande = recherche.get("type") as TypeNote | null;
  const type = typeDemande && onglets.includes(typeDemande) ? typeDemande : (composanteAOuvrir(affectation) ?? onglets[0]);

  return (
    <div className="flex flex-col gap-6">
      <Feuille key={type} affectation={affectation} type={type} onglets={onglets} onChangerType={(t) => setRecherche({ type: t }, { replace: true })} />
    </div>
  );
}

function Feuille({
  affectation,
  type,
  onglets,
  onChangerType,
}: {
  affectation: MonAffectation;
  type: TypeNote;
  onglets: TypeNote[];
  onChangerType: (t: TypeNote) => void;
}) {
  const clientRequetes = useQueryClient();
  const cle = ["feuilles", affectation.id, type];
  const feuille = useQuery({ queryKey: cle, queryFn: () => appelerApi<FeuilleSaisie>(`/affectations/${affectation.id}/notes/?type=${type}`), retry: false });
  // Colonne CC en lecture à côté de la SN ou du rattrapage, comme sur la maquette.
  const avecCC = (type === "SN" || type === "RATTRAPAGE") && "CC" in affectation.composantes;
  const cc = useQuery({
    queryKey: ["feuilles", affectation.id, "CC"],
    queryFn: () => appelerApi<FeuilleSaisie>(`/affectations/${affectation.id}/notes/?type=CC`),
    enabled: avecCC,
  });

  const [cellules, setCellules] = useState<Record<number, Cellule>>({});
  const [modifiees, setModifiees] = useState(false);
  const [page, setPage] = useState(1);
  const [enregistreLe, setEnregistreLe] = useState<string | null>(affectation.derniere_modification);
  const [soumission, setSoumission] = useState(false);

  useEffect(() => {
    if (!feuille.data) return;
    setCellules(Object.fromEntries(feuille.data.lignes.map((l) => [l.ligne, { texte: versTexte(l) }])));
    setModifiees(false);
  }, [feuille.data]);

  const lignes = feuille.data?.lignes ?? [];
  const lectures = useMemo(() => Object.fromEntries(lignes.map((l) => [l.ligne, lire(cellules[l.ligne]?.texte ?? "")])), [lignes, cellules]);
  const erreursLocales = lignes.filter((l) => lectures[l.ligne]?.erreur).length;
  const saisies = lignes.filter((l) => lectures[l.ligne] && (lectures[l.ligne].absent || lectures[l.ligne].valeur !== null)).length;
  const valeursCC = useMemo(() => Object.fromEntries((cc.data?.lignes ?? []).map((l) => [l.matricule, l])), [cc.data]);

  const corps = (): EnregistrementNotes => ({
    type,
    notes: lignes.map((l) => ({ ligne: l.ligne, valeur: lectures[l.ligne].absent ? null : lectures[l.ligne].valeur, absent: lectures[l.ligne].absent })),
  });

  // PUT et soumettre renvoient la feuille à jour (backend lot 4).
  const apresEnregistrement = (f: FeuilleSaisie) => {
    clientRequetes.setQueryData(cle, f);
    setEnregistreLe(new Date().toISOString());
    setModifiees(false);
    clientRequetes.invalidateQueries({ queryKey: ["affectations", "moi"] });
    clientRequetes.invalidateQueries({ queryKey: ["tableau-de-bord"] });
  };
  const enregistrer = useMutation({
    mutationFn: () => appelerApi<FeuilleSaisie>(`/affectations/${affectation.id}/notes/`, { methode: "PUT", corps: corps() }),
    onSuccess: apresEnregistrement,
  });
  const soumettre = useMutation({
    mutationFn: async () => {
      // On enregistre d'abord ce qui est à l'écran, puis on soumet (RG-NOT-04).
      if (modifiees) await appelerApi(`/affectations/${affectation.id}/notes/`, { methode: "PUT", corps: corps() });
      return appelerApi<FeuilleSaisie>(`/affectations/${affectation.id}/notes/soumettre/`, { methode: "POST", corps: { type } });
    },
    onSuccess: (f) => {
      apresEnregistrement(f);
      setSoumission(false);
    },
  });

  // Erreurs du serveur « notes[i].valeur » rattachées à la ligne i de l'envoi.
  const erreurServeur = (enregistrer.error ?? soumettre.error) as Error | null;
  const erreursParLigne: Record<number, string> = {};
  if (erreurServeur instanceof ErreurApi) {
    for (const [champ, messages] of Object.entries(erreurServeur.erreurs)) {
      const m = /^notes\[(\d+)\]/.exec(champ);
      if (m && lignes[Number(m[1])]) erreursParLigne[lignes[Number(m[1])].ligne] = messages.join(" ");
    }
  }

  const statut = feuille.data?.statut ?? null;
  const verrouillee = statut === "SOUMISE" || statut === "PUBLIEE";
  const periodeOuverte = feuille.data?.periode.ouverte ?? false;
  const lectureSeule = verrouillee || !periodeOuverte;
  const visibles = lignes.slice((page - 1) * TAILLE_PAGE, page * TAILLE_PAGE);
  const libelleType = TYPE_NOTE[type];
  const titreSection = `${affectation.ec.intitule} (EC ${affectation.ec.code}) · ${affectation.section} · ${INTERVENTION[affectation.intervention].libelle}`;
  const libelleStatut = (t: TypeNote) => {
    const e = affectation.composantes[t];
    if (!e) return TYPE_NOTE[t];
    return `${TYPE_NOTE[t]} · ${e.statut === null ? "à saisir" : e.statut === "BROUILLON" ? "brouillon" : e.statut === "SOUMISE" ? "soumise" : "publiée"}`;
  };

  return (
    <>
      <EnTetePage
        titre="Saisie des notes"
        filAriane={{ libelle: "Mes affectations", chemin: "/mes-affectations", courant: titreSection }}
        action={
          feuille.data && (
            <Badge variant={periodeOuverte ? "succes" : "neutre"} className="h-8 px-3 text-label">
              <Clock className="size-4" aria-hidden />
              {periodeOuverte ? `Période de saisie ouverte jusqu'au ${formaterDate(feuille.data.periode.fin)}` : "Période de saisie fermée"}
            </Badge>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <CarteChiffre libelle="Étudiants" valeur={feuille.data ? lignes.length : "–"} />
        <CarteChiffre libelle={`Notes de ${libelleType} saisies`} valeur={feuille.data ? `${saisies} / ${lignes.length}` : "–"} />
        <CarteChiffre libelle="Pondération" valeur={feuille.data?.ponderation ? formaterPonderation(Object.entries(feuille.data.ponderation).map(([type, poids]) => ({ type, poids: poids ?? 0 })), true) : "–"} />
        <CarteChiffre libelle="Note minimale de l'EC" valeur={feuille.data && feuille.data.note_minimale !== null ? `${formaterSeuil(feuille.data.note_minimale)} / 20` : "–"} />
      </div>

      <Card className="overflow-hidden p-0">
        <Onglets libelle="Composantes" actif={type} onChange={onChangerType} className="px-4" onglets={onglets.map((t) => ({ valeur: t, libelle: libelleStatut(t) }))} />

        {feuille.isPending && <Chargement texte="Chargement de la feuille de notes…" />}
        {feuille.isError &&
          (feuille.error instanceof ErreurApi && (feuille.error.statut === 400 || feuille.error.statut === 409) ? (
            <EtatVide icone={Lock}>{feuille.error.message}</EtatVide>
          ) : (
            <ErreurChargement erreur={feuille.error} onReessayer={() => feuille.refetch()} />
          ))}

        {feuille.data && (
          <>
            {verrouillee && (
              <Alert variant={statut === "PUBLIEE" ? "succes" : "info"} className="m-4">
                {statut === "PUBLIEE"
                  ? "Ces notes sont publiées : les étudiants les voient. Une correction passe par la scolarité."
                  : "Ces notes sont soumises : elles ne sont plus modifiables. La scolarité les publiera."}
              </Alert>
            )}
            {!verrouillee && !periodeOuverte && (
              <Alert variant="attente" className="m-4">
                La période de saisie est fermée : les notes ne peuvent pas être enregistrées pour l'instant.
              </Alert>
            )}
            {lignes.length === 0 ? (
              <EtatVide icone={UsersRound}>
                {type === "RATTRAPAGE" ? "Aucun étudiant de cette classe n'a d'EC au rattrapage." : "Aucun étudiant dans cette section pour l'instant."}
              </EtatVide>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-body-sm">
                  <thead className="sticky top-0 bg-bg">
                    <tr className="border-b border-border">
                      <th scope="col" className="sticky left-0 bg-bg px-4 py-3 font-semibold text-ink">Matricule</th>
                      <th scope="col" className="px-4 py-3 font-semibold text-ink">Noms et prénoms</th>
                      {avecCC && <th scope="col" className="px-4 py-3 text-right font-semibold text-ink">CC</th>}
                      <th scope="col" className="w-36 px-4 py-3 text-right font-semibold text-ink">{libelleType} / 20</th>
                      <th scope="col" className="px-4 py-3 font-semibold text-ink">État</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibles.map((l) => {
                      const lecture = lectures[l.ligne] ?? { valeur: null, absent: false };
                      const erreur = lecture.erreur ?? erreursParLigne[l.ligne];
                      const ccLigne = valeursCC[l.matricule];
                      return (
                        <tr key={l.ligne} className={cn("h-row border-b border-border last:border-0", erreur && "bg-danger-bg")}>
                          <td className={cn("sticky left-0 px-4 py-2 text-text tabular-nums", erreur ? "bg-danger-bg" : "bg-surface")}>{l.matricule}</td>
                          <th scope="row" className="px-4 py-2 text-left font-normal text-ink">{l.nom}</th>
                          {avecCC && <td className="px-4 py-2 text-right text-text tabular-nums">{ccLigne ? formaterNoteOuAbsent(ccLigne.valeur, ccLigne.absent) : "—"}</td>}
                          <td className="px-4 py-1.5">
                            <input
                              aria-label={`${libelleType} de ${l.nom}`}
                              aria-invalid={erreur ? true : undefined}
                              inputMode="decimal"
                              placeholder="—"
                              disabled={lectureSeule}
                              value={cellules[l.ligne]?.texte ?? ""}
                              onChange={(e) => {
                                setCellules({ ...cellules, [l.ligne]: { texte: e.target.value } });
                                setModifiees(true);
                              }}
                              className="h-9 w-full rounded-sm border border-border bg-surface px-3 text-right text-body text-ink tabular-nums placeholder:text-text-muted focus-visible:border-action disabled:cursor-not-allowed disabled:bg-neutral-bg aria-invalid:border-2 aria-invalid:border-danger"
                            />
                          </td>
                          <td className="px-4 py-2">
                            {erreur ? (
                              <span className="font-semibold text-danger">{erreur}</span>
                            ) : lecture.absent ? (
                              <Badge variant="attente">Absent(e)</Badge>
                            ) : lecture.valeur !== null ? (
                              <span className="text-text">Saisie</span>
                            ) : (
                              <span className="text-text-muted">À saisir</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {lignes.length > TAILLE_PAGE && <Pagination page={page} total={lignes.length} onPage={setPage} unite={["étudiant", "étudiants"]} />}

            {!lectureSeule && lignes.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border px-4 py-4">
                <p className="text-body-sm text-text-muted" role="status">
                  {modifiees ? "Modifications non enregistrées." : enregistreLe ? `Brouillon enregistré le ${formaterDateHeure(enregistreLe)}` : "Saisissez une note de 0 à 20 (virgule acceptée) ou ABS pour un absent."}
                </p>
                <div className="flex flex-wrap gap-3">
                  <Button variant="outline" disabled={!modifiees || erreursLocales > 0 || enregistrer.isPending} onClick={() => enregistrer.mutate()}>
                    {enregistrer.isPending ? "Enregistrement…" : "Enregistrer le brouillon"}
                  </Button>
                  <Button disabled={erreursLocales > 0 || saisies < lignes.length} onClick={() => setSoumission(true)}>
                    Soumettre les notes de {libelleType}
                  </Button>
                </div>
              </div>
            )}
            {erreurServeur && !(erreurServeur instanceof ErreurApi && Object.keys(erreurServeur.erreurs).length) && (
              <Alert variant="danger" className="mx-4 mb-4">
                {erreurServeur.message}
              </Alert>
            )}
          </>
        )}
      </Card>

      <p className="text-caption text-text-muted">Une fois soumises, les notes ne sont plus modifiables par l'enseignant ; la scolarité les publie.</p>

      <FenetreConfirmation
        ouverte={soumission}
        onFermer={() => {
          soumettre.reset();
          setSoumission(false);
        }}
        titre={`Soumettre les notes de ${libelleType}`}
        description={`${saisies} notes pour ${affectation.section}. Après soumission, vous ne pourrez plus les modifier ; la scolarité les publiera.`}
        libelleAction={`Soumettre les notes de ${libelleType}`}
        libelleEnCours="Soumission…"
        enCours={soumettre.isPending}
        erreur={soumettre.error}
        onConfirmer={() => soumettre.mutate()}
      />
    </>
  );
}
