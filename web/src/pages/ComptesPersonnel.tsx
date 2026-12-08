import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, UsersRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ChampListe, ChampTexte } from "@/components/formulaire";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, CarteChiffre } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { appelerApi, ErreurApi, type Page } from "@/lib/api";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

/** Compte du personnel (docs/api.md, « Comptes du personnel »). */
type Compte = {
  id: number;
  nom: string;
  prenoms: string;
  nom_complet: string;
  email: string;
  telephone: string;
  role: RolePersonnel;
  role_libelle: string;
  actif: boolean;
  mdp_provisoire: boolean;
  date_creation: string;
};

type RolePersonnel = "ENSEIGNANT" | "SCOLARITE" | "ADMIN";

const ROLES: { valeur: RolePersonnel; libelle: string; pluriel: string }[] = [
  { valeur: "ENSEIGNANT", libelle: "Enseignant", pluriel: "Enseignants" },
  { valeur: "SCOLARITE", libelle: "Scolarité", pluriel: "Agents de scolarité" },
  { valeur: "ADMIN", libelle: "Administrateur", pluriel: "Administrateurs" },
];

const TAILLE_PAGE = 20; // docs/api.md : 20 par page.

/** Mot de passe provisoire à remettre en main propre (RG-ADM-08), affiché une seule fois. */
type Provisoire = { titre: string; nomComplet: string; motDePasse: string };

/** F02 · Comptes du personnel (maquette Admin-comptes). */
export function ComptesPersonnel() {
  const [page, setPage] = useState(1);
  const [recherche, setRecherche] = useState("");
  const [creation, setCreation] = useState(false);
  const [modification, setModification] = useState<Compte | null>(null);
  const [reinitialisation, setReinitialisation] = useState<Compte | null>(null);
  const [provisoire, setProvisoire] = useState<Provisoire | null>(null);

  const parametres = new URLSearchParams({ page: String(page) });
  if (recherche.trim()) parametres.set("q", recherche.trim());

  const liste = useQuery({
    queryKey: ["comptes", "liste", page, recherche.trim()],
    queryFn: () => appelerApi<Page<Compte>>(`/comptes/?${parametres}`),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1>Comptes du personnel</h1>
          <p className="text-text-muted">Enseignants, agents de scolarité et administrateurs. Les étudiants ont leur propre parcours.</p>
        </div>
        <Button onClick={() => setCreation(true)}>Créer un compte</Button>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        {ROLES.map((role) => (
          <CompteurRole key={role.valeur} role={role.valeur} libelle={role.pluriel} />
        ))}
      </div>

      <div className={cn("grid gap-6", provisoire && "xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start")}>
        <Card className="overflow-hidden p-0">
          <div className="border-b border-border p-4">
            <div className="relative max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
              <Input
                type="search"
                aria-label="Rechercher un compte par nom ou e-mail"
                placeholder="Rechercher par nom ou e-mail"
                className="pl-9"
                value={recherche}
                onChange={(e) => {
                  setRecherche(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>

          {liste.isError ? (
            <div className="p-4">
              <Alert variant="danger">{liste.error.message}</Alert>
            </div>
          ) : liste.data && liste.data.count === 0 ? (
            <EtatVide recherche={recherche.trim()} onCreer={() => setCreation(true)} />
          ) : (
            <TableauComptes
              comptes={liste.data?.results ?? []}
              chargement={liste.isPending}
              onModifier={setModification}
              onReinitialiser={setReinitialisation}
            />
          )}

          {liste.data && liste.data.count > 0 && (
            <Pagination page={page} total={liste.data.count} onPage={setPage} precedent={!!liste.data.previous} suivant={!!liste.data.next} />
          )}
        </Card>

        {provisoire && <CarteMotDePasseProvisoire provisoire={provisoire} onTerminer={() => setProvisoire(null)} />}
      </div>

      <FenetreCreation
        ouverte={creation}
        onFermer={() => setCreation(false)}
        onCree={(compte, motDePasse) => {
          setCreation(false);
          setProvisoire({ titre: "Compte créé", nomComplet: compte.nom_complet, motDePasse });
        }}
      />
      <FenetreModification compte={modification} onFermer={() => setModification(null)} />
      <FenetreReinitialisation
        compte={reinitialisation}
        onFermer={() => setReinitialisation(null)}
        onReinitialise={(compte, motDePasse) => {
          setReinitialisation(null);
          setProvisoire({ titre: "Mot de passe réinitialisé", nomComplet: compte.nom_complet, motDePasse });
        }}
      />
    </div>
  );
}

function CompteurRole({ role, libelle }: { role: RolePersonnel; libelle: string }) {
  const compteur = useQuery({
    queryKey: ["comptes", "compteur", role],
    queryFn: () => appelerApi<Page<Compte>>(`/comptes/?role=${role}`),
    select: (page) => page.count,
  });
  return <CarteChiffre libelle={libelle} valeur={compteur.data ?? "–"} />;
}

function BadgeRole({ compte }: { compte: Compte }) {
  return <Badge variant={compte.role === "ENSEIGNANT" ? "selection" : "neutre"}>{compte.role_libelle}</Badge>;
}

function BadgeEtat({ compte }: { compte: Compte }) {
  if (!compte.actif) return <Badge variant="danger">Désactivé</Badge>;
  if (compte.mdp_provisoire) return <Badge variant="attente">Mot de passe provisoire</Badge>;
  return <Badge variant="succes">Actif</Badge>;
}

function TableauComptes({
  comptes,
  chargement,
  onModifier,
  onReinitialiser,
}: {
  comptes: Compte[];
  chargement: boolean;
  onModifier: (compte: Compte) => void;
  onReinitialiser: (compte: Compte) => void;
}) {
  const { utilisateur } = useSession();
  const reactiver = useModificationCompte();

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-body-sm">
        <thead className="sticky top-0 bg-bg">
          <tr className="border-b border-border">
            <th scope="col" className="sticky left-0 bg-bg px-4 py-3 font-semibold text-ink">Nom</th>
            <th scope="col" className="px-4 py-3 font-semibold text-ink">E-mail</th>
            <th scope="col" className="px-4 py-3 font-semibold text-ink">Rôle</th>
            <th scope="col" className="px-4 py-3 font-semibold text-ink">État</th>
            <th scope="col" className="px-4 py-3">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {chargement && (
            <tr>
              <td colSpan={5} className="px-4 py-6 text-text-muted" role="status">
                Chargement des comptes…
              </td>
            </tr>
          )}
          {comptes.map((compte) => (
            <tr key={compte.id} className="h-row border-b border-border last:border-0">
              <th scope="row" className="sticky left-0 bg-surface px-4 py-2 font-semibold text-ink">
                {compte.nom_complet}
              </th>
              <td className="px-4 py-2 text-text">{compte.email}</td>
              <td className="px-4 py-2">
                <BadgeRole compte={compte} />
              </td>
              <td className="px-4 py-2">
                <BadgeEtat compte={compte} />
              </td>
              <td className="px-4 py-2">
                <div className="flex justify-end gap-4">
                  {compte.actif ? (
                    <>
                      {compte.id !== utilisateur?.id && (
                        <Button variant="link" size="inline" onClick={() => onModifier(compte)}>
                          Modifier
                        </Button>
                      )}
                      <Button variant="link" size="inline" onClick={() => onReinitialiser(compte)}>
                        Réinitialiser
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="link"
                      size="inline"
                      disabled={reactiver.isPending}
                      onClick={() => reactiver.mutate({ id: compte.id, actif: true })}
                    >
                      Réactiver
                    </Button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EtatVide({ recherche, onCreer }: { recherche: string; onCreer: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <UsersRound className="size-8 text-text-muted" aria-hidden />
      {recherche ? (
        <p className="text-text-muted">Aucun compte ne correspond à « {recherche} ». Vérifiez l'orthographe ou cherchez par e-mail.</p>
      ) : (
        <>
          <p className="text-text-muted">Aucun compte du personnel pour l'instant. Créez le premier pour un enseignant ou un agent de scolarité.</p>
          <Button variant="outline" onClick={onCreer}>
            Créer un compte
          </Button>
        </>
      )}
    </div>
  );
}

function Pagination({
  page,
  total,
  onPage,
  precedent,
  suivant,
}: {
  page: number;
  total: number;
  onPage: (page: number) => void;
  precedent: boolean;
  suivant: boolean;
}) {
  const debut = (page - 1) * TAILLE_PAGE + 1;
  const fin = Math.min(page * TAILLE_PAGE, total);
  return (
    <div className="flex items-center justify-between gap-4 border-t border-border px-4 py-3">
      <p className="text-body-sm text-text-muted">
        {debut} à {fin} sur {total} {total > 1 ? "comptes" : "compte"}
      </p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={!precedent} onClick={() => onPage(page - 1)}>
          ‹ Précédent
        </Button>
        <Button variant="outline" size="sm" disabled={!suivant} onClick={() => onPage(page + 1)}>
          Suivant ›
        </Button>
      </div>
    </div>
  );
}

async function copier(texte: string) {
  // navigator.clipboard n'existe qu'en HTTPS ou sur localhost ; sur le réseau local de démo, repli.
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(texte);
    return;
  }
  const zone = document.createElement("textarea");
  zone.value = texte;
  zone.setAttribute("readonly", "");
  zone.style.position = "fixed";
  zone.style.opacity = "0";
  document.body.appendChild(zone);
  zone.select();
  document.execCommand("copy");
  zone.remove();
}

function CarteMotDePasseProvisoire({ provisoire, onTerminer }: { provisoire: Provisoire; onTerminer: () => void }) {
  const [copie, setCopie] = useState(false);
  return (
    <Card className="p-6 shadow-md" role="status" aria-live="polite">
      <CardTitle>{provisoire.titre}</CardTitle>
      <p className="mt-3 text-body-sm text-text">
        Mot de passe provisoire de <strong className="text-ink">{provisoire.nomComplet}</strong> :
      </p>
      <div className="mt-3 flex gap-2">
        <output className="flex h-control flex-1 items-center rounded-sm bg-neutral-bg px-4 font-display text-h3 tracking-widest text-ink tabular-nums">
          {provisoire.motDePasse}
        </output>
        <Button
          variant="outline"
          onClick={async () => {
            await copier(provisoire.motDePasse);
            setCopie(true);
          }}
        >
          {copie ? "Copié" : "Copier"}
        </Button>
      </div>
      <p className="mt-3 text-body-sm text-text-muted">
        Remettez-le en main propre. Il ne sera plus affiché ; la personne devra le changer à sa première connexion.
      </p>
      <div className="mt-4 flex justify-end">
        <Button onClick={onTerminer}>Terminé</Button>
      </div>
    </Card>
  );
}

function FenetreCreation({
  ouverte,
  onFermer,
  onCree,
}: {
  ouverte: boolean;
  onFermer: () => void;
  onCree: (compte: Compte, motDePasse: string) => void;
}) {
  const clientRequetes = useQueryClient();
  const vide = { nom: "", prenoms: "", email: "", role: "ENSEIGNANT" as RolePersonnel };
  const [valeurs, setValeurs] = useState(vide);

  const creer = useMutation({
    mutationFn: () =>
      appelerApi<Compte & { mot_de_passe_provisoire: string }>("/comptes/", { methode: "POST", corps: valeurs }),
    onSuccess: ({ mot_de_passe_provisoire, ...compte }) => {
      clientRequetes.invalidateQueries({ queryKey: ["comptes"] });
      setValeurs(vide);
      creer.reset();
      onCree(compte, mot_de_passe_provisoire);
    },
  });
  const erreurs = creer.error instanceof ErreurApi ? creer.error.erreurs : {};

  function soumettre(evenement: FormEvent) {
    evenement.preventDefault();
    creer.mutate();
  }

  return (
    <Dialog
      open={ouverte}
      onOpenChange={(ouvert) => {
        if (!ouvert) {
          creer.reset();
          onFermer();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Créer un compte du personnel</DialogTitle>
          <DialogDescription>Un mot de passe provisoire sera généré, à remettre en main propre.</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={soumettre} noValidate>
          {creer.error && !(creer.error instanceof ErreurApi && creer.error.statut === 400) && (
            <Alert variant="danger">{creer.error.message}</Alert>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <ChampTexte
              libelle="Nom(s)"
              autoComplete="off"
              value={valeurs.nom}
              onChange={(e) => setValeurs({ ...valeurs, nom: e.target.value })}
              erreurs={erreurs.nom}
            />
            <ChampTexte
              libelle="Prénom(s)"
              autoComplete="off"
              value={valeurs.prenoms}
              onChange={(e) => setValeurs({ ...valeurs, prenoms: e.target.value })}
              erreurs={erreurs.prenoms}
            />
          </div>
          <ChampTexte
            libelle="E-mail"
            type="email"
            autoComplete="off"
            value={valeurs.email}
            onChange={(e) => setValeurs({ ...valeurs, email: e.target.value })}
            erreurs={erreurs.email}
          />
          <ChampListe
            libelle="Rôle"
            value={valeurs.role}
            onChange={(e) => setValeurs({ ...valeurs, role: e.target.value as RolePersonnel })}
            options={ROLES}
            erreurs={erreurs.role}
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Annuler
              </Button>
            </DialogClose>
            <Button type="submit" disabled={creer.isPending}>
              {creer.isPending ? "Création…" : "Créer le compte"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function useModificationCompte() {
  const clientRequetes = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...modification }: { id: number; role?: RolePersonnel; actif?: boolean }) =>
      appelerApi<Compte>(`/comptes/${id}/`, { methode: "PATCH", corps: modification }),
    onSuccess: () => clientRequetes.invalidateQueries({ queryKey: ["comptes"] }),
  });
}

function FenetreModification({ compte, onFermer }: { compte: Compte | null; onFermer: () => void }) {
  const modifier = useModificationCompte();
  const [role, setRole] = useState<RolePersonnel | null>(null);
  const roleChoisi = role ?? compte?.role ?? "ENSEIGNANT";

  function fermer() {
    setRole(null);
    modifier.reset();
    onFermer();
  }

  async function enregistrer(modification: { role?: RolePersonnel; actif?: boolean }) {
    if (!compte) return;
    await modifier.mutateAsync({ id: compte.id, ...modification }).then(fermer, () => undefined);
  }

  return (
    <Dialog open={compte !== null} onOpenChange={(ouvert) => !ouvert && fermer()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Modifier le compte</DialogTitle>
          <DialogDescription>{compte ? `${compte.nom_complet} · ${compte.email}` : ""}</DialogDescription>
        </DialogHeader>
        {modifier.error && <Alert variant="danger">{modifier.error.message}</Alert>}
        <ChampListe
          libelle="Rôle"
          value={roleChoisi}
          onChange={(e) => setRole(e.target.value as RolePersonnel)}
          options={ROLES}
        />
        <div className="rounded-md border border-border p-4">
          <p className="text-label text-ink">Désactiver le compte</p>
          <p className="mt-1 text-body-sm text-text-muted">
            La personne ne pourra plus se connecter. Vous pourrez réactiver le compte à tout moment.
          </p>
          <Button variant="outline" size="sm" className="mt-3" disabled={modifier.isPending} onClick={() => enregistrer({ actif: false })}>
            Désactiver le compte
          </Button>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={fermer}>
            Annuler
          </Button>
          <Button disabled={modifier.isPending || roleChoisi === compte?.role} onClick={() => enregistrer({ role: roleChoisi })}>
            Enregistrer le rôle
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FenetreReinitialisation({
  compte,
  onFermer,
  onReinitialise,
}: {
  compte: Compte | null;
  onFermer: () => void;
  onReinitialise: (compte: Compte, motDePasse: string) => void;
}) {
  const clientRequetes = useQueryClient();
  const reinitialiser = useMutation({
    mutationFn: (cible: Compte) =>
      appelerApi<{ mot_de_passe_provisoire: string }>(`/comptes/${cible.id}/reinitialiser-mot-de-passe/`, { methode: "POST" }),
    onSuccess: ({ mot_de_passe_provisoire }, cible) => {
      clientRequetes.invalidateQueries({ queryKey: ["comptes"] });
      reinitialiser.reset();
      onReinitialise(cible, mot_de_passe_provisoire);
    },
  });

  return (
    <Dialog
      open={compte !== null}
      onOpenChange={(ouvert) => {
        if (!ouvert) {
          reinitialiser.reset();
          onFermer();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Réinitialiser le mot de passe</DialogTitle>
          <DialogDescription>
            {compte?.nom_complet} recevra un mot de passe provisoire. Son mot de passe actuel ne fonctionnera plus.
          </DialogDescription>
        </DialogHeader>
        {reinitialiser.error && <Alert variant="danger">{reinitialiser.error.message}</Alert>}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Annuler</Button>
          </DialogClose>
          <Button disabled={reinitialiser.isPending} onClick={() => compte && reinitialiser.mutate(compte)}>
            Réinitialiser le mot de passe
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
