"""Tableau de bord par rôle (F15) : GET /tableau-de-bord/ → indicateurs[], taches[], calendrier[].

Forme lue par le client web (précision du contrat, api.md ne détaille pas les éléments) :
- ``indicateurs[]`` : {libelle, valeur} ;
- ``taches[]`` : {titre, detail, statut: {libelle, ton}, lien: {libelle, chemin}}, ton parmi
  neutre, succes, attente, danger ; chemin = route du client web ;
- ``calendrier[]`` : {libelle, debut, fin}, dates locales AAAA-MM-JJ (comme ``rattrapage`` de F14).
Tout est calculé sur le périmètre du rôle connecté.
"""
from django.db.models import Q, Sum
from django.utils import timezone
from drf_spectacular.utils import OpenApiTypes, extend_schema
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from admission.models import Candidature
from comptes.models import ROLES_PERSONNEL, Role, Utilisateur
from notes.models import Note
from notes.services import lignes_de_la_section
from scolarite.models import Affectation, Etudiant, Inscription, Section
from scolarite.serializers import inscription_courante
from structure.models import UE, AnneeAcademique, Parametre, Periode, liste_parametre

LIBELLES_TYPES = {"CC": "CC", "TP": "TP", "SN": "SN", "NOTE": "Note unique", "RATTRAPAGE": "Rattrapage"}


def indicateur(cle, libelle, valeur):
    """``cle`` sert seulement à lire le code ; le client reçoit {libelle, valeur}."""
    return {"libelle": libelle, "valeur": valeur}


# État d'une tâche → statut affiché {libelle, ton}.
STATUTS = {
    "BLOQUANT": ("Bloquant", "danger"),
    "A_COMPLETER": ("À compléter", "attente"),
    "A_VERIFIER": ("À vérifier", "attente"),
    "A_FAIRE": ("À faire", "attente"),
    "BROUILLON": ("Brouillon", "neutre"),
}
# Lien par défaut de chaque tâche : (libellé, route du client web).
LIENS = {
    "ec_sans_titulaire": ("Affectations", "/affectations"),
    "programme_incomplet": ("Structure", "/structure"),
    "mdp_provisoire": ("Comptes", "/comptes"),
    "dossiers": ("Dossiers", "/dossiers"),
    "inscriptions": ("Inscriptions", "/inscriptions"),
    "placement": ("Inscriptions", "/inscriptions"),
    "publication": ("Notes", "/notes"),
    "confirmer": ("Mon inscription", "/mon-inscription"),
    "rattrapage": ("Mes notes", "/mes-notes"),
    "complement": ("Mon dossier", "/mon-dossier"),
    "pieces": ("Mon dossier", "/mon-dossier"),
    "soumettre": ("Mon dossier", "/mon-dossier"),
}


def tache(cle, titre, detail, etat, nombre=None, lien=None):
    libelle_statut, ton = STATUTS[etat]
    libelle_lien, chemin = lien or LIENS[cle]
    return {
        "titre": titre,
        "detail": detail,
        "statut": {"libelle": libelle_statut, "ton": ton},
        "lien": {"libelle": libelle_lien, "chemin": chemin},
    }


def calendrier(annee, types=None):
    if annee is None:
        return []
    periodes = Periode.objects.filter(annee=annee).order_by("debut")
    if types:
        periodes = periodes.filter(type__in=types)
    return [
        {
            "libelle": p.get_type_display() + (f" · semestre {p.semestre}" if p.semestre else ""),
            "debut": timezone.localdate(p.debut),
            "fin": timezone.localdate(p.fin),
        }
        for p in periodes
    ]


# --- Administrateur ----------------------------------------------------------


def ecs_sans_titulaire(annee):
    """EC du programme de chaque classe de l'année sans affectation « Classe » (F05)."""
    manquants = []
    for section in Section.objects.filter(annee=annee, type=Section.Type.CLASSE).select_related("specialite"):
        semestres = (2 * section.niveau - 1, 2 * section.niveau)
        ues = UE.objects.filter(semestre__in=semestres, specialite__code__in={section.specialite.code, "TC"})
        affectes = set(Affectation.objects.filter(section=section).values_list("ec_id", flat=True))
        for ue in ues.prefetch_related("ecs"):
            for ec in ue.ecs.all():
                if ec.id not in affectes:
                    manquants.append(f"{ec.intitule} ({ec.code}) · {section.libelle}")
    return manquants


def programmes_incomplets():
    """Semestres dont les UE ne totalisent pas les crédits attendus (paramètre credits_semestre)."""
    attendu = Parametre.valeur_de("credits_semestre")
    totaux = UE.objects.values("semestre", "specialite__code").annotate(total=Sum("credits")).order_by("semestre", "specialite__code")
    return [f"S{t['semestre']} · {t['specialite__code']} : {t['total']} crédits sur {attendu}" for t in totaux if t["total"] != attendu]


def tableau_admin(utilisateur, annee):
    personnel = Utilisateur.objects.filter(role__in=ROLES_PERSONNEL)
    taches = []
    if annee:
        manquants = ecs_sans_titulaire(annee)
        if manquants:
            taches.append(tache("ec_sans_titulaire", f"{len(manquants)} EC sans titulaire", " ; ".join(manquants[:3]), "BLOQUANT", len(manquants)))
    incomplets = programmes_incomplets()
    if incomplets:
        taches.append(tache("programme_incomplet", f"{len(incomplets)} semestre(s) incomplet(s)", " ; ".join(incomplets[:3]), "A_COMPLETER", len(incomplets)))
    provisoires = personnel.filter(actif=True, mdp_provisoire=True).count()
    if provisoires:
        taches.append(tache("mdp_provisoire", f"{provisoires} compte(s) jamais utilisé(s)", "Mot de passe provisoire non changé", "A_VERIFIER", provisoires))
    return {
        "indicateurs": [
            indicateur("annee", "Année en cours", annee.libelle if annee else None),
            indicateur("enseignants_actifs", "Enseignants actifs", personnel.filter(role=Role.ENSEIGNANT, actif=True).count()),
            indicateur("etudiants_inscrits", "Étudiants inscrits", Inscription.objects.filter(annee=annee).count() if annee else 0),
            indicateur("comptes_personnel", "Comptes du personnel", personnel.count()),
        ],
        "taches": taches,
        "calendrier": calendrier(annee),
    }


# --- Enseignant --------------------------------------------------------------


def tableau_enseignant(utilisateur, annee):
    from scolarite.views import avancement

    affectations = Affectation.objects.filter(enseignant=utilisateur, section__annee=annee).select_related(
        "ec__ue", "section__annee"
    ).prefetch_related("ec__composantes") if annee else Affectation.objects.none()
    etats = [avancement(a) for a in affectations]
    taches = []
    for etat in etats:
        for type_, composante in etat["composantes"].items():
            if composante["statut"] in (Note.Statut.SOUMISE, Note.Statut.PUBLIEE):
                continue
            effectif = composante.get("effectif", etat["effectif"])
            brouillon = composante["statut"] == Note.Statut.BROUILLON
            taches.append(
                tache(
                    "saisie",
                    f"{LIBELLES_TYPES[type_]} {'à terminer' if brouillon else 'à saisir'}",
                    f"EC {etat['ec']['code']} · {etat['section']} · {composante['saisies']} / {effectif} saisies",
                    "BROUILLON" if brouillon else "A_FAIRE",
                    lien=("Continuer" if brouillon else "Saisir", f"/mes-affectations/{etat['id']}?type={type_}"),
                )
            )
    eleves = set()
    for affectation in affectations:
        eleves.update(lignes_de_la_section(affectation.ec, affectation.section).values_list("inscription__etudiant_id", flat=True))
    maintenant = timezone.now()
    saisie = (
        Periode.objects.filter(annee=annee, type=Periode.Type.SAISIE, ouverte=True, fin__gte=maintenant).order_by("fin").first()
        if annee
        else None
    )
    return {
        "indicateurs": [
            indicateur("affectations", "Affectations", len(etats)),
            indicateur("saisies_a_terminer", "Saisies à terminer", len(taches)),
            indicateur("etudiants_suivis", "Étudiants suivis", len(eleves)),
            indicateur("fin_saisie", "Fin de la saisie", timezone.localdate(saisie.fin) if saisie else None),
        ],
        "taches": taches,
        "calendrier": calendrier(annee, [Periode.Type.SAISIE, Periode.Type.RATTRAPAGE]),
    }


# --- Scolarité ---------------------------------------------------------------


def tableau_scolarite(utilisateur, annee):
    from notes.views import composantes_a_publier

    a_examiner = Candidature.objects.filter(statut__in=[Candidature.Statut.SOUMIS, Candidature.Statut.EN_EXAMEN]).count()
    inscriptions = Inscription.objects.filter(annee=annee) if annee else Inscription.objects.none()
    a_valider = inscriptions.filter(statut=Inscription.Statut.CONFIRMEE).count()
    non_placees = inscriptions.filter(Q(classe__isnull=True) | Q(groupe_tp__isnull=True)).count()
    a_publier = len(composantes_a_publier())
    taches = []
    if a_examiner:
        taches.append(tache("dossiers", f"{a_examiner} dossier(s) à examiner", "Dossiers soumis ou en examen", "A_FAIRE", a_examiner))
    if a_valider:
        taches.append(tache("inscriptions", f"{a_valider} inscription(s) à valider", "Inscriptions confirmées par les étudiants", "A_FAIRE", a_valider))
    if non_placees:
        taches.append(tache("placement", f"{non_placees} étudiant(s) à placer", "Sans classe ou sans groupe de TP", "A_COMPLETER", non_placees))
    if a_publier:
        taches.append(tache("publication", f"{a_publier} composante(s) à publier", "Notes soumises par les enseignants", "A_FAIRE", a_publier))
    return {
        "indicateurs": [
            indicateur("dossiers_a_examiner", "Dossiers à examiner", a_examiner),
            indicateur("inscriptions_a_valider", "Inscriptions à valider", a_valider),
            indicateur("composantes_a_publier", "Composantes à publier", a_publier),
            indicateur("etudiants_inscrits", "Étudiants inscrits", inscriptions.count()),
        ],
        "taches": taches,
        "calendrier": calendrier(annee),
    }


# --- Étudiant ----------------------------------------------------------------


def tableau_etudiant(utilisateur, annee):
    from resultats.services import resultats_publies, semestre_par_defaut

    etudiant = Etudiant.objects.filter(utilisateur=utilisateur).first()
    inscription = inscription_courante(etudiant) if etudiant else None
    indicateurs = [indicateur("matricule", "Matricule", etudiant.matricule if etudiant else None)]
    taches = []
    if inscription:
        resultats = resultats_publies(inscription, semestre_par_defaut(inscription))
        indicateurs += [
            indicateur("inscription", "Inscription", inscription.get_statut_display()),
            indicateur("semestre", "Semestre", resultats["semestre"]),
            indicateur("moyenne", "Moyenne du semestre", resultats["moyenne"]),
            indicateur("credits", "Crédits acquis", f"{resultats['credits']['acquis']} / {resultats['credits']['total']}"),
        ]
        if inscription.statut == Inscription.Statut.PROPOSEE:
            taches.append(tache("confirmer", "Confirmer votre inscription", f"Année {inscription.annee.libelle}", "A_FAIRE"))
        if resultats["rattrapage"]:
            ecs = resultats["rattrapage"]["ecs"]
            taches.append(tache("rattrapage", f"{len(ecs)} EC à repasser au rattrapage", ", ".join(ecs), "A_FAIRE", len(ecs)))
    return {"indicateurs": indicateurs, "taches": taches, "calendrier": calendrier(inscription.annee if inscription else annee)}


# --- Candidat ----------------------------------------------------------------


def tableau_candidat(utilisateur, annee):
    candidature = Candidature.objects.filter(utilisateur=utilisateur).order_by("-id").first()
    attendues = liste_parametre("pieces_obligatoires")
    indicateurs, taches, agenda = [], [], []
    if candidature:
        deposees = candidature.pieces.count()
        indicateurs = [
            indicateur("dossier", "Dossier", candidature.get_statut_display()),
            indicateur("pieces", "Pièces déposées", f"{deposees} / {len(attendues)}"),
        ]
        if candidature.statut == Candidature.Statut.COMPLEMENT_DEMANDE:
            taches.append(tache("complement", "Compléter votre dossier", candidature.motif, "A_FAIRE"))
        elif candidature.statut == Candidature.Statut.BROUILLON:
            manquantes = candidature.types_manquants()
            if manquantes:
                taches.append(tache("pieces", f"{len(manquantes)} pièce(s) à déposer", ", ".join(manquantes), "A_FAIRE", len(manquantes)))
            else:
                taches.append(tache("soumettre", "Soumettre votre dossier", "Toutes les pièces sont déposées", "A_FAIRE"))
        vague = candidature.vague
        agenda = [{"libelle": "Admission", "debut": timezone.localdate(vague.debut), "fin": timezone.localdate(vague.fin)}]
    return {"indicateurs": indicateurs, "taches": taches, "calendrier": agenda}


TABLEAUX = {
    Role.ADMIN: tableau_admin,
    Role.ENSEIGNANT: tableau_enseignant,
    Role.SCOLARITE: tableau_scolarite,
    Role.ETUDIANT: tableau_etudiant,
    Role.CANDIDAT: tableau_candidat,
}


class TableauDeBordView(APIView):
    """GET /tableau-de-bord/ — Tous · F15 : indicateurs[], taches[], calendrier[] du rôle connecté."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: OpenApiTypes.OBJECT})
    def get(self, request):
        annee = AnneeAcademique.active()
        donnees = TABLEAUX[request.user.role](request.user, annee)
        return Response({"role": request.user.role, "annee": annee.libelle if annee else None, **donnees})

