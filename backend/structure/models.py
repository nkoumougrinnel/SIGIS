"""Année, périodes, spécialités, UE, EC, composantes et paramètres (F03, F17, F18).

Champs : docs/uml/02-classes.md. Le programme (UE, EC, composantes) est commun à
toutes les années ; l'année porte les périodes et les sections (app scolarite).
"""
from decimal import Decimal, InvalidOperation

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models, transaction

from sigis.exceptions import Conflit

NOTE_MIN = Decimal("0")
NOTE_MAX = Decimal("20")


class AnneeAcademique(models.Model):
    class Statut(models.TextChoices):
        PREPARATION = "PREPARATION", "En préparation"
        ACTIVE = "ACTIVE", "Active"
        CLOTUREE = "CLOTUREE", "Clôturée"

    libelle = models.CharField("libellé", max_length=9, unique=True, help_text="Ex. 2026-2027")
    date_debut = models.DateField("date de début")
    date_fin = models.DateField("date de fin")
    statut = models.CharField(max_length=11, choices=Statut.choices, default=Statut.PREPARATION)

    class Meta:
        verbose_name = "année académique"
        verbose_name_plural = "années académiques"
        ordering = ["-date_debut"]

    def __str__(self):
        return self.libelle

    @classmethod
    def active(cls):
        """L'année active, ou None (une seule à la fois, docs/uml/04-etats.md)."""
        return cls.objects.filter(statut=cls.Statut.ACTIVE).first()

    def activer(self):
        """Préparation → Active (F17). 409 si une autre année est active ou si l'année n'est pas en préparation."""
        with transaction.atomic():
            # Verrou sur toutes les années : deux activations simultanées ne peuvent pas réussir.
            list(AnneeAcademique.objects.select_for_update().all())
            self.refresh_from_db()
            if self.statut != self.Statut.PREPARATION:
                raise Conflit("Seule une année en préparation peut être activée.", code="annee_non_en_preparation")
            if AnneeAcademique.objects.filter(statut=self.Statut.ACTIVE).exclude(pk=self.pk).exists():
                raise Conflit("Une autre année est déjà active.", code="autre_annee_active")
            self.statut = self.Statut.ACTIVE
            self.save(update_fields=["statut"])

    def cloturer(self):
        """Active → Clôturée (F22, RG-VAL-09). Appelé par resultats.cloture, qui fige les résultats."""
        if self.statut != self.Statut.ACTIVE:
            raise Conflit("Seule l'année active peut être clôturée.", code="annee_non_active")
        self.statut = self.Statut.CLOTUREE
        self.save(update_fields=["statut"])

    def suivante(self):
        """L'année qui suit celle-ci (la première qui commence après sa fin), ou None."""
        return AnneeAcademique.objects.filter(date_debut__gt=self.date_fin).order_by("date_debut").first()


class Periode(models.Model):
    """Période ouverte et fermée par la scolarité (F18)."""

    class Type(models.TextChoices):
        ADMISSION = "ADMISSION", "Admission"
        INSCRIPTION = "INSCRIPTION", "Inscription"
        SAISIE = "SAISIE", "Saisie des notes"
        RATTRAPAGE = "RATTRAPAGE", "Rattrapage"

    annee = models.ForeignKey(AnneeAcademique, on_delete=models.CASCADE, related_name="periodes")
    type = models.CharField(max_length=11, choices=Type.choices)
    # Vide pour les périodes qui ne portent pas sur un semestre (admission, inscription).
    semestre = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=[MinValueValidator(1), MaxValueValidator(6)]
    )
    debut = models.DateTimeField("début")
    fin = models.DateTimeField()
    ouverte = models.BooleanField(default=False)

    class Meta:
        verbose_name = "période"
        ordering = ["debut", "id"]

    def __str__(self):
        semestre = f" S{self.semestre}" if self.semestre else ""
        return f"{self.get_type_display()}{semestre} {self.annee}"


class Specialite(models.Model):
    """TC pour le tronc commun (S1 à S3), puis IR, RC, RT à partir du S4 (référentiel, partie 4)."""

    class Code(models.TextChoices):
        TC = "TC", "Tronc commun"
        IR = "IR", "Informatique et Réseaux"
        RC = "RC", "Radiocommunications"
        RT = "RT", "Réseaux et Télécoms"

    code = models.CharField(max_length=2, choices=Code.choices, unique=True)
    nom = models.CharField(max_length=100)

    class Meta:
        verbose_name = "spécialité"
        ordering = ["id"]

    def __str__(self):
        return self.code


# Référentiel, partie 4 : tronc commun aux semestres 1 à 3, spécialités à partir du semestre 4.
DERNIER_SEMESTRE_TRONC_COMMUN = 3


def niveau_du_semestre(semestre):
    """Niveau = semestre ÷ 2 arrondi au-dessus (S1 et S2 → ITT1), docs/uml/02-classes.md."""
    return (semestre + 1) // 2


class UE(models.Model):
    """Unité d'enseignement : porte les crédits et la note de validation (« validée à »)."""

    class Categorie(models.TextChoices):
        FONDAMENTALE = "FONDAMENTALE", "Fondamentale"
        OPTIONNELLE = "OPTIONNELLE", "Optionnelle"
        TRANSVERSALE = "TRANSVERSALE", "Transversale"

    code = models.CharField(max_length=10)
    specialite = models.ForeignKey(Specialite, on_delete=models.PROTECT, related_name="ues")
    semestre = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(6)])
    categorie = models.CharField("catégorie", max_length=12, choices=Categorie.choices)
    credits = models.PositiveSmallIntegerField("crédits", validators=[MinValueValidator(1)])
    # RG-VAL-04 : note de validation de l'UE (10 ou 12 selon le programme officiel).
    valide_a = models.DecimalField(
        "validée à", max_digits=4, decimal_places=2, validators=[MinValueValidator(NOTE_MIN), MaxValueValidator(NOTE_MAX)]
    )

    class Meta:
        verbose_name = "UE"
        verbose_name_plural = "UE"
        ordering = ["semestre", "specialite_id", "code"]
        # Les codes des semestres 4 à 6 se répètent d'une spécialité à l'autre (IT41 en IR, RC et RT).
        constraints = [models.UniqueConstraint(fields=["code", "specialite"], name="ue_code_unique_par_specialite")]

    def __str__(self):
        return f"{self.code} ({self.specialite})"

    @property
    def niveau(self):
        return niveau_du_semestre(self.semestre)


class EC(models.Model):
    """Élément constitutif : porte les composantes, leurs poids et sa note minimale (RG-VAL-03)."""

    ue = models.ForeignKey(UE, on_delete=models.CASCADE, related_name="ecs")
    code = models.CharField(max_length=10)
    intitule = models.CharField("intitulé", max_length=200)
    note_minimale = models.DecimalField(
        "note minimale", max_digits=4, decimal_places=2, validators=[MinValueValidator(NOTE_MIN), MaxValueValidator(NOTE_MAX)]
    )
    heures_cm = models.PositiveSmallIntegerField("heures de CM", default=0)
    heures_td = models.PositiveSmallIntegerField("heures de TD", default=0)
    heures_tp = models.PositiveSmallIntegerField("heures de TP", default=0)

    class Meta:
        verbose_name = "EC"
        verbose_name_plural = "EC"
        ordering = ["ue__semestre", "ue__code", "code"]
        constraints = [models.UniqueConstraint(fields=["ue", "code"], name="ec_code_unique_par_ue")]

    def __str__(self):
        return f"{self.code} {self.intitule}"

    @property
    def types_composantes(self):
        return {c.type for c in self.composantes.all()}


class Composante(models.Model):
    """Composante d'évaluation d'un EC et son poids en % (RG-NOT-02 : total 100 par EC)."""

    class Type(models.TextChoices):
        CC = "CC", "Contrôle continu"
        TP = "TP", "Travaux pratiques"
        SN = "SN", "Session normale"
        NOTE = "NOTE", "Note unique"

    ec = models.ForeignKey(EC, on_delete=models.CASCADE, related_name="composantes")
    type = models.CharField(max_length=4, choices=Type.choices)
    poids = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(100)])

    class Meta:
        verbose_name = "composante"
        ordering = ["ec_id", "id"]
        constraints = [models.UniqueConstraint(fields=["ec", "type"], name="composante_unique_par_ec")]

    def __str__(self):
        return f"{self.ec.code} {self.type} {self.poids} %"


class Parametre(models.Model):
    """Valeurs encore incertaines, modifiables par l'administrateur (référentiel, partie 6).

    Les lignes et leurs valeurs provisoires sont créées par la migration 0002 ;
    le code ne lit jamais une valeur en dur, il passe par ``Parametre.valeur_de``.
    """

    cle = models.CharField("clé", max_length=50, unique=True)
    valeur = models.CharField(max_length=200)

    class Meta:
        verbose_name = "paramètre"
        ordering = ["cle"]

    def __str__(self):
        return f"{self.cle} = {self.valeur}"

    @classmethod
    def valeur_de(cls, cle):
        """Valeur typée d'un paramètre connu (voir PARAMETRES)."""
        brute = cls.objects.get(cle=cle).valeur
        return PARAMETRES[cle]["type"](brute)


def _decimal(valeur):
    try:
        resultat = Decimal(str(valeur).strip().replace(",", "."))
    except InvalidOperation as exc:
        raise ValueError("Nombre décimal attendu.") from exc
    if not resultat.is_finite():
        raise ValueError("Nombre décimal attendu.")
    return resultat


def _entier(valeur):
    return int(str(valeur).strip())


def _texte(valeur):
    return str(valeur).strip()


# Paramètres connus : type de la valeur et règle qui l'utilise. Les valeurs sont en base.
PARAMETRES = {
    "note_eliminatoire": {"type": _decimal, "libelle": "Note éliminatoire d'un EC (RG-VAL-04)"},
    "note_minimale_ec": {"type": _decimal, "libelle": "Note minimale par défaut d'un nouvel EC (RG-VAL-03)"},
    "credits_semestre": {"type": _entier, "libelle": "Crédits par semestre"},
    "credits_annee": {"type": _entier, "libelle": "Crédits par année, seuil « Admis » (RG-VAL-07)"},
    "credits_passage": {"type": _entier, "libelle": "Crédits minimum pour passer avec dette (RG-VAL-07)"},
    "pieces_formats": {"type": _texte, "libelle": "Formats acceptés pour les pièces du dossier"},
    "pieces_taille_max_mo": {"type": _entier, "libelle": "Taille maximale d'une pièce, en Mo"},
    "pieces_obligatoires": {"type": _texte, "libelle": "Types de pièces obligatoires du dossier, séparés par des virgules"},
    "matricule_lettre": {"type": _texte, "libelle": "Lettre du matricule (ex. T dans 26T015)"},
}


def liste_parametre(cle):
    """Valeur d'un paramètre texte découpée aux virgules, en majuscules."""
    return [element.strip().upper() for element in Parametre.valeur_de(cle).split(",") if element.strip()]
