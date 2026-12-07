# Cas de test

Ces cas sont automatisés dans le dépôt (tests du backend). Ils utilisent les EC réels du semestre 1 (programme officiel) et des valeurs d'exemple, à remplacer par les données réelles quand elles seront fournies : pondérations CC 40 / SN 60 (EC sans TP) et CC 20 / TP 20 / SN 60 (EC avec TP) ; note de validation de l'UE 10 ou 12 selon le programme ; note minimale des EC 10 ou 12 ; note éliminatoire 7.

## Calculs

| Réf. | Données | Résultat attendu |
|---|---|---|
| T-CAL-01 | EC sans TP (Algèbre 1) : CC 12, SN 14 | 12 × 0,4 + 14 × 0,6 = 13,20 |
| T-CAL-02 | EC avec TP (Analyse 1) : CC 10, TP 15, SN 12 | 2 + 3 + 7,2 = 12,20 |
| T-CAL-03 | UE IT11 (validée à 10) : Analyse 1 = 13,20 (min 12), Algèbre 1 = 8,00 (min 10) | Moyenne simple 10,60 ≥ 10, aucun EC sous 7 → UE validée par compensation, 5 crédits acquis, pas de rattrapage |
| T-CAL-04 | UE IT11 (validée à 10) : Analyse 1 = 13,20 (min 12), Algèbre 1 = 6,50 (min 10) | Moyenne 9,85 < 10 et Algèbre 1 sous 7 → UE non validée ; rattrapage pour Algèbre 1 seulement |
| T-CAL-05 | UE IT12 (validée à 10) : Optique = 12,00 (min 12), Électromagnétisme = 7,50 (min 10), Électrocinétique = 9,00 (min 10) | Moyenne 9,50 < 10 → UE non validée ; rattrapage pour Électromagnétisme et Électrocinétique, pas pour Optique |
| T-CAL-06 | Suite de T-CAL-04 : Algèbre 1 = CC 8, SN 5,5 ; rattrapage 11 | La note 11 remplace la SN : Algèbre 1 = 3,2 + 6,6 = 9,80 ; UE IT11 = 11,50 → validée |
| T-CAL-07 | Semestre : IT11 (5 cr) = 11,50 ; IT15 (4 cr) = 14,00 | (57,5 + 56) ÷ 9 = 12,61 |
| T-CAL-08 | CC 15, SN = ABS | 6,00 ; mention ABS conservée |
| T-CAL-09 | Saisies 20,5 ; -1 ; 12,555 | Les trois refusées |
| T-CAL-10 | Crédits annuels : 60 ; 48 ; 36 | Admis ; Admis avec dette ; Redouble |
| T-CAL-11 | Niveau 2 à 60 crédits, dette de niveau 1 non soldée | Passage en niveau 3 refusé |
| T-CAL-12 | Moyenne d'UE 9,996 | Arrondie à 10,00 → validée |
| T-CAL-13 | Validation d'un dossier en 2026 | Matricule au format 26 + lettre majuscule + 3 chiffres (ex. 26K014), unique |

## Autorisations

| Réf. | Situation | Attendu |
|---|---|---|
| T-AZ-01 | Étudiant appelle la saisie de notes | 403 |
| T-AZ-02 | Étudiant demande les notes ou le relevé d'un autre | 403 |
| T-AZ-03 | Enseignant de TP saisit pour un groupe non affecté | 403 |
| T-AZ-04 | Enseignant de TP saisit une note de CC ou de SN | 403 |
| T-AZ-05 | Enseignant modifie une note soumise | Refusé (409) |
| T-AZ-06 | Étudiant lit des notes non publiées | Aucune note |
| T-AZ-07 | Candidat ouvre la pièce d'un autre | 403 |
| T-AZ-08 | Scolarité crée un compte du personnel | 403 |
| T-AZ-09 | Sans jeton ou jeton expiré | 401 |
| T-AZ-10 | Création de compte candidat avec un code désactivé ou hors période | Refusé (400) |
| T-AZ-11 | Note de rattrapage pour un EC non éligible | Refusé |
| T-AZ-12 | Saisie de notes hors période de saisie | Refusé (409) |
| T-AZ-13 | Modification d'une note après la clôture de l'année | Refusé (409) |
