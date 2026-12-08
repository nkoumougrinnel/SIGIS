"""Étudiants, sections, affectations, inscriptions (F04, F05, F08, F09, F20, F24).

Champs : docs/uml/02-classes.md.
"""
import re

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator, RegexValidator
from django.db import models
from django.utils import timezone
from simple_history.models import HistoricalRecords

from sigis.exceptions import Conflit
from structure.models import EC, AnneeAcademique, Parametre, Specialite

# Référentiel, partie 6 : année sur 2 chiffres + une lettre majuscule + numéro sur 3 chiffres (ex. 26T015).
FORMAT_MATRICULE = re.compile(r"^\d{2}[A-Z]\d{3}$")


class Etudiant(models.Model):
    """Fiche étudiant, créée à la validation du dossier (RG-ADM-05) ou par import (F20)."""

    utilisateur = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="etudiant")
    # RG-ADM-05 : unique, immuable, jamais réattribué (la fiche n'est jamais supprimée : PROTECT partout).
    matricule = models.CharField(
        max_length=6,
        unique=True,
        validators=[RegexValidator(FORMAT_MATRICULE, "Format attendu : 2 chiffres, une lettre majuscule, 3 chiffres.")],
    )
    date_naissance = models.DateField("date de naissance")
    photo = models.ImageField(upload_to="photos/", blank=True)

    class Meta:
        verbose_name = "étudiant"
        ordering = ["utilisateur__nom", "utilisateur__prenoms"]

    def __str__(self):
        return f"{self.matricule} {self.utilisateur.nom_complet}"

    def save(self, *args, **kwargs):
        if self.pk:
            ancien = Etudiant.objects.filter(pk=self.pk).values_list("matricule", flat=True).first()
            if ancien and ancien != self.matricule:
                raise ValueError("Le matricule est immuable (RG-ADM-05).")
        super().save(*args, **kwargs)


def prochain_matricule(annee_civile):
    """Matricule suivant pour l'année civile donnée (RG-ADM-05, T-CAL-13).

    À appeler dans une transaction qui a verrouillé l'année académique
    (select_for_update), pour que deux validations simultanées ne prennent pas le même numéro.
    La lettre est le paramètre « matricule_lettre ».
    """
    prefixe = f"{annee_civile % 100:02d}"
    lettre = Parametre.valeur_de("matricule_lettre")
    numeros = [
        int(m[3:]) for m in Etudiant.objects.filter(matricule__startswith=prefixe).values_list("matricule", flat=True)
    ]
    numero = max(numeros, default=0) + 1
    if numero > 999:
        raise ValueError("Plus aucun numéro de matricule disponible pour cette année.")
    return f"{prefixe}{lettre}{numero:03d}"


class Section(models.Model):
    """Classe (CM, TD, CC, SN) ou groupe de TP d'un niveau, pour une année (référentiel, partie 4)."""

    class Type(models.TextChoices):
        CLASSE = "CLASSE", "Classe"
        GROUPE_TP = "GROUPE_TP", "Groupe de TP"

    annee = models.ForeignKey(AnneeAcademique, on_delete=models.PROTECT, related_name="sections")
    specialite = models.ForeignKey(Specialite, on_delete=models.PROTECT, related_name="sections")
    niveau = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(3)])
    type = models.CharField(max_length=9, choices=Type.choices)
    nom = models.CharField(max_length=50)

    class Meta:
        verbose_name = "section"
        ordering = ["annee_id", "niveau", "specialite_id", "type", "nom"]
        constraints = [
            models.UniqueConstraint(
                fields=["annee", "niveau", "specialite", "type", "nom"], name="section_unique_par_annee"
            )
        ]

    def __str__(self):
        return self.libelle

    @property
    def libelle(self):
        """Ex. « ITT1 · A » (docs/api.md, GET /affectations/moi/)."""
        return f"ITT{self.niveau} · {self.nom}"


class Affectation(models.Model):
    """Enseignant + EC + intervention + section (+ année, portée par la section). RG-NOT-03."""

    class Intervention(models.TextChoices):
        CLASSE = "CLASSE", "Titulaire (CM, TD, CC, SN)"
        TP = "TP", "Encadrant de TP"

    enseignant = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="affectations")
    ec = models.ForeignKey(EC, on_delete=models.PROTECT, related_name="affectations")
    section = models.ForeignKey(Section, on_delete=models.PROTECT, related_name="affectations")
    intervention = models.CharField(max_length=6, choices=Intervention.choices)

    class Meta:
        verbose_name = "affectation"
        ordering = ["section__niveau", "ec__code", "section__type", "section__nom"]
        # docs/uml/02-classes.md : un seul titulaire par EC et par section.
        constraints = [models.UniqueConstraint(fields=["ec", "section"], name="un_titulaire_par_ec_et_section")]

    def __str__(self):
        return f"{self.ec.code} · {self.section} · {self.enseignant}"


class Inscription(models.Model):
    """Inscription annuelle (RG-INS-01 : une par étudiant et par année ; RG-INS-04 : historisée)."""

    class Statut(models.TextChoices):
        PROPOSEE = "PROPOSEE", "Proposée"
        CONFIRMEE = "CONFIRMEE", "Confirmée"
        VALIDEE = "VALIDEE", "Validée"

    class Decision(models.TextChoices):
        ADMIS = "ADMIS", "Admis"
        ADMIS_AVEC_DETTE = "ADMIS_AVEC_DETTE", "Admis avec dette"
        REDOUBLE = "REDOUBLE", "Redouble"

    etudiant = models.ForeignKey(Etudiant, on_delete=models.PROTECT, related_name="inscriptions")
    annee = models.ForeignKey(AnneeAcademique, on_delete=models.PROTECT, related_name="inscriptions")
    specialite = models.ForeignKey(Specialite, on_delete=models.PROTECT, related_name="inscriptions")
    niveau = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(3)])
    classe = models.ForeignKey(
        Section, on_delete=models.PROTECT, null=True, blank=True, related_name="inscriptions_classe"
    )
    groupe_tp = models.ForeignKey(
        Section, on_delete=models.PROTECT, null=True, blank=True, related_name="inscriptions_groupe_tp"
    )
    statut = models.CharField(max_length=9, choices=Statut.choices, default=Statut.PROPOSEE)
    decision = models.CharField(max_length=16, choices=Decision.choices, null=True, blank=True)

    history = HistoricalRecords()

    class Meta:
        verbose_name = "inscription"
        ordering = ["-annee__date_debut", "id"]
        constraints = [models.UniqueConstraint(fields=["etudiant", "annee"], name="une_inscription_par_annee")]

    def __str__(self):
        return f"{self.etudiant.matricule} {self.annee} ITT{self.niveau}"

    @staticmethod
    def ecs_du_programme(niveau, specialite):
        """RG-INS-02 : EC du programme du niveau et de la spécialité.

        Le programme d'un niveau couvre ses deux semestres ; les UE du tronc commun
        s'y ajoutent pour une spécialité (ITT2 : S3 en tronc commun, S4 dans la spécialité).
        """
        semestres = (2 * niveau - 1, 2 * niveau)
        codes = {specialite.code, Specialite.Code.TC}
        return EC.objects.filter(ue__semestre__in=semestres, ue__specialite__code__in=codes)

    @classmethod
    def proposer(cls, etudiant, annee, niveau, specialite):
        """Crée l'inscription proposée et ses lignes (RG-INS-02).

        Les EC en dette s'ajouteront à la clôture (lot 5, RG-VAL-08).
        """
        inscription = cls.objects.create(etudiant=etudiant, annee=annee, niveau=niveau, specialite=specialite)
        ecs = cls.ecs_du_programme(niveau, specialite)
        LigneInscription.objects.bulk_create(LigneInscription(inscription=inscription, ec=ec) for ec in ecs)
        return inscription

    def _verifier_annee_ouverte(self):
        if self.annee.statut == AnneeAcademique.Statut.CLOTUREE:
            raise Conflit("L'année est clôturée.", code="annee_cloturee")

    def confirmer(self):
        """Proposée → Confirmée par l'étudiant (RG-INS-03) ; 409 si la période d'inscription est fermée."""
        from structure.models import Periode

        if self.statut != self.Statut.PROPOSEE:
            raise Conflit("Seule une inscription proposée peut être confirmée.", code="statut_incompatible")
        maintenant = timezone.now()
        ouverte = Periode.objects.filter(
            annee_id=self.annee_id, type=Periode.Type.INSCRIPTION, ouverte=True, debut__lte=maintenant, fin__gte=maintenant
        ).exists()
        if not ouverte:
            raise Conflit("La période d'inscription est fermée.", code="periode_fermee")
        self.statut = self.Statut.CONFIRMEE
        self.save()

    def valider(self):
        """Confirmée → Validée par la scolarité (F09) ; 409 si l'inscription n'est pas confirmée."""
        if self.statut != self.Statut.CONFIRMEE:
            raise Conflit("L'inscription n'est pas confirmée.", code="inscription_non_confirmee")
        self.statut = self.Statut.VALIDEE
        self.save()

    def placer(self, **champs):
        """Placement par la scolarité (F04, RG-INS-03) : spécialité, classe, groupe de TP. Historisé (RG-INS-04)."""
        self._verifier_annee_ouverte()
        nouvelle_specialite = champs.get("specialite")
        for champ, valeur in champs.items():
            setattr(self, champ, valeur)
        self.save()
        if nouvelle_specialite is not None:
            self.synchroniser_lignes()

    def synchroniser_lignes(self):
        """RG-INS-02 après un changement de spécialité : les lignes suivent le programme.

        Les EC en dette sont gardés ; un EC qui a déjà des notes ne peut pas être retiré (409).
        """
        attendus = set(self.ecs_du_programme(self.niveau, self.specialite).values_list("id", flat=True))
        a_retirer = self.lignes.filter(en_dette=False).exclude(ec_id__in=attendus)
        if a_retirer.filter(notes__isnull=False).exists():
            raise Conflit(
                "Changement de spécialité impossible : des notes existent pour des EC de l'ancien programme.",
                code="notes_saisies",
            )
        a_retirer.delete()
        presents = set(self.lignes.values_list("ec_id", flat=True))
        LigneInscription.objects.bulk_create(
            LigneInscription(inscription=self, ec_id=ec_id) for ec_id in attendus - presents
        )


class LigneInscription(models.Model):
    """Un EC suivi dans l'inscription ; en_dette s'il est repris d'une année précédente (RG-VAL-08)."""

    inscription = models.ForeignKey(Inscription, on_delete=models.CASCADE, related_name="lignes")
    ec = models.ForeignKey(EC, on_delete=models.PROTECT, related_name="lignes_inscription")
    en_dette = models.BooleanField(default=False)

    class Meta:
        verbose_name = "ligne d'inscription"
        ordering = ["ec__ue__semestre", "ec__ue__code", "ec__code"]
        constraints = [models.UniqueConstraint(fields=["inscription", "ec"], name="un_ec_par_inscription")]

    def __str__(self):
        return f"{self.inscription} · {self.ec.code}"
