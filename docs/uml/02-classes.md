# Diagramme de classes

Modèle de données : il dicte les modèles Django, donc les tables PostgreSQL et le contrat d'API.

- Calculé, jamais saisi (RG-VAL-10) : moyennes d'EC, d'UE, de semestre et décisions. `ResultatUE` n'est écrit qu'à la clôture, pour figer les décisions.
- Unicité : e-mail ; matricule ; une inscription par étudiant et par année ; une note par ligne d'inscription et par type ; un seul titulaire par EC et par section.
- Historique (RG-INS-04, RG-NOT-06) : `CorrectionNote` garde ancienne valeur, nouvelle, motif, auteur et date ; les inscriptions sont historisées.
- Niveau d'une UE = semestre ÷ 2 arrondi au-dessus (S1 et S2 → ITT1). Spécialité TC pour le tronc commun.

```mermaid
classDiagram
  direction TB
  class Utilisateur {
    +email : str unique
    +nom : str
    +prenoms : str
    +telephone : str
    +role : CANDIDAT, ETUDIANT, ENSEIGNANT, SCOLARITE, ADMIN
    +mdp_provisoire : bool
    +actif : bool
    +changer_mot_de_passe()
  }
  class AnneeAcademique {
    +libelle : str
    +date_debut : date
    +date_fin : date
    +statut : PREPARATION, ACTIVE, CLOTUREE
    +cloturer()
  }
  class Periode {
    +type : ADMISSION, INSCRIPTION, SAISIE, RATTRAPAGE
    +semestre : int
    +debut : datetime
    +fin : datetime
    +ouverte : bool
  }
  class Specialite {
    +code : TC, IR, RC, RT
    +nom : str
  }
  class UE {
    +code : str
    +semestre : int 1 à 6
    +categorie : FONDAMENTALE, OPTIONNELLE, TRANSVERSALE
    +credits : int
    +valide_a : decimal
  }
  class EC {
    +code : str
    +intitule : str
    +note_minimale : decimal
    +heures_cm : int
    +heures_td : int
    +heures_tp : int
  }
  class Composante {
    +type : CC, TP, SN, NOTE
    +poids : int
  }
  class Section {
    +niveau : int 1 à 3
    +type : CLASSE, GROUPE_TP
    +nom : str
  }
  class Affectation {
    +intervention : CLASSE, TP
  }
  class VagueAdmission {
    +code_acces : str
    +debut : datetime
    +fin : datetime
    +active : bool
    +regenerer_code()
  }
  class Candidature {
    +statut : BROUILLON, SOUMIS, EN_EXAMEN, COMPLEMENT_DEMANDE, VALIDE, REJETE
    +date_naissance : date
    +soumise_le : datetime
    +motif : str
    +soumettre()
    +valider()
    +rejeter(motif)
    +demander_complement(motif)
  }
  class Piece {
    +type : str
    +fichier : file
    +avis : A_VERIFIER, CONFORME, NON_CONFORME
    +motif : str
  }
  class Etudiant {
    +matricule : str unique
    +date_naissance : date
    +photo : image
  }
  class Inscription {
    +niveau : int
    +statut : PROPOSEE, CONFIRMEE, VALIDEE
    +decision : ADMIS, ADMIS_AVEC_DETTE, REDOUBLE
    +confirmer()
    +valider()
  }
  class LigneInscription {
    +en_dette : bool
  }
  class Note {
    +type : CC, TP, SN, RATTRAPAGE, NOTE
    +valeur : decimal 0 à 20
    +absent : bool
    +statut : BROUILLON, SOUMISE, PUBLIEE
    +soumettre()
    +publier()
    +corriger(valeur, motif)
  }
  class CorrectionNote {
    +ancienne_valeur : decimal
    +nouvelle_valeur : decimal
    +motif : str
    +le : datetime
  }
  class ResultatUE {
    +moyenne : decimal
    +validee : bool
    +credits_acquis : int
  }
  class Parametre {
    +cle : str
    +valeur : str
  }

  Utilisateur "1" -- "0..1" Etudiant : profil
  Utilisateur "1" -- "0..*" Candidature : dépose
  AnneeAcademique "1" *-- "0..*" Periode
  AnneeAcademique "1" -- "0..*" VagueAdmission
  VagueAdmission "1" -- "0..*" Candidature
  Candidature "1" *-- "1..*" Piece
  Candidature "0..1" -- "0..1" Etudiant : crée
  Specialite "1" -- "0..*" UE
  UE "1" *-- "1..*" EC
  EC "1" *-- "1..3" Composante
  AnneeAcademique "1" -- "0..*" Section
  Specialite "1" -- "0..*" Section
  Utilisateur "1" -- "0..*" Affectation : enseignant
  EC "1" -- "0..*" Affectation
  Section "1" -- "0..*" Affectation
  Etudiant "1" -- "0..*" Inscription
  AnneeAcademique "1" -- "0..*" Inscription
  Specialite "1" -- "0..*" Inscription
  Section "1" -- "0..*" Inscription : classe et groupe TP
  Inscription "1" *-- "1..*" LigneInscription
  EC "1" -- "0..*" LigneInscription
  LigneInscription "1" *-- "0..*" Note
  Utilisateur "1" -- "0..*" Note : saisie par
  Note "1" *-- "0..*" CorrectionNote
  Inscription "1" *-- "0..*" ResultatUE : figé à la clôture
  UE "1" -- "0..*" ResultatUE
```
