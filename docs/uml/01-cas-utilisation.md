# Cas d'utilisation

Les 5 rôles et leurs cas d'utilisation, avec le numéro de fonctionnalité du référentiel. Tous ont aussi F01 (connexion, mot de passe) et F15 (tableau de bord).

```mermaid
flowchart TB
  C((Candidat)) --> gC
  E((Étudiant)) --> gE
  T((Enseignant)) --> gT
  S((Scolarité)) --> gS
  A((Administrateur)) --> gA
  subgraph gC["Candidat"]
    direction TB
    c1(["Créer son compte avec le code d'accès · F06"]) ~~~ c2(["Déposer son dossier et ses pièces · F06"])
  end
  subgraph gE["Étudiant"]
    direction TB
    e1(["Confirmer son inscription · F09"]) ~~~ e2(["Consulter ses notes publiées · F14"]) ~~~ e3(["Télécharger relevé et attestation · F14 F23"])
  end
  subgraph gT["Enseignant"]
    direction TB
    t1(["Saisir les notes de ses sections · F10"]) ~~~ t2(["Soumettre les notes · F11"]) ~~~ t3(["Saisir le rattrapage · F21"])
  end
  subgraph gS["Scolarité"]
    direction TB
    s1(["Gérer le code d'accès de la vague · F19"]) ~~~ s2(["Examiner, valider ou rejeter un dossier · F07 F08"]) ~~~ s3(["Importer les étudiants existants · F20"]) ~~~ s4(["Placer en sections et spécialité · F04"]) ~~~ s5(["Ouvrir et fermer les périodes · F18"]) ~~~ s6(["Publier et corriger les notes · F11 F12"]) ~~~ s7(["Clôturer le semestre et l'année · F22"]) ~~~ s8(["Consulter un dossier étudiant · F24"])
  end
  subgraph gA["Administrateur"]
    direction TB
    a1(["Créer l'année académique · F17"]) ~~~ a2(["Gérer la structure UE et EC · F03"]) ~~~ a3(["Affecter les enseignants · F05"]) ~~~ a4(["Gérer les comptes du personnel · F02"])
  end
```
