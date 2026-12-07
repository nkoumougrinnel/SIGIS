# Diagrammes d'états

Chaque transition est une action de l'API réservée à un rôle ; une transition absente est refusée par le serveur.

## Candidature

```mermaid
stateDiagram-v2
  direction LR
  state "En examen" as EnExamen
  state "Complément demandé" as Complement
  state "Validé" as Valide
  state "Rejeté" as Rejete
  [*] --> Brouillon : compte créé avec le code d'accès
  Brouillon --> Soumis : soumettre · candidat
  Soumis --> EnExamen : ouvrir · scolarité
  EnExamen --> Complement : demander un complément · motif
  Complement --> Soumis : redéposer · candidat
  EnExamen --> Valide : valider · 4 pièces conformes
  EnExamen --> Rejete : rejeter · motif
  Valide --> [*] : fiche étudiant et matricule
  Rejete --> [*]
```

## Note

```mermaid
stateDiagram-v2
  direction LR
  state "Soumise" as Soumise
  state "Publiée" as Publiee
  [*] --> Brouillon : première saisie · enseignant affecté
  Brouillon --> Brouillon : enregistrer · période ouverte
  Brouillon --> Soumise : soumettre · enseignant
  Soumise --> Publiee : publier · scolarité
  Publiee --> Publiee : corriger avec motif · scolarité, historisé
  Publiee --> [*] : clôture de l'année, figée
```

## Inscription et année académique

```mermaid
stateDiagram-v2
  direction LR
  state "Inscription" as I {
    direction LR
    state "Proposée" as Proposee
    state "Confirmée" as Confirmee
    state "Validée" as Validee
    [*] --> Proposee : validation du dossier, import ou clôture N-1
    Proposee --> Confirmee : confirmer · étudiant
    Confirmee --> Validee : valider · scolarité
  }
  state "Année académique" as A {
    direction LR
    state "En préparation" as Prep
    state "Active" as Act
    state "Clôturée" as Clo
    [*] --> Prep : créer · administrateur
    Prep --> Act : activer · une seule année active
    Act --> Clo : clôturer après le rattrapage · scolarité
  }
```
