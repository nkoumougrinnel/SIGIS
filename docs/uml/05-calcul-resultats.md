# Calcul des résultats

Algorithme appliqué par le serveur, de la moyenne d'un EC à la décision de l'année (RG-VAL-01 à 08). Vérifié par les cas T-CAL.

```mermaid
flowchart TB
  a([Notes publiées d'un étudiant pour un semestre]) --> b[Moyenne de chaque EC = somme des composantes × poids · RG-VAL-01]
  b --> c[Moyenne de chaque UE = moyenne simple de ses EC · RG-VAL-02]
  c --> d{Moyenne de l'UE ≥ validé à, et aucun EC sous 7 ?}
  d -- oui --> e[UE validée, crédits acquis · les EC se compensent · RG-VAL-04]
  d -- non --> f[UE non validée · rattrapage pour ses seuls EC sous leur note minimale · RG-VAL-06]
  f --> g[La note de rattrapage remplace la SN, puis on recalcule]
  g --> c
  e --> h[Moyenne du semestre = moyenne des UE pondérée par les crédits · RG-VAL-05]
  f -. après le rattrapage .-> h
  h --> i{Crédits de l'année}
  i -- 60 --> j([Admis])
  i -- 42 à 59 --> k([Admis avec dette · EC ratés repris l'année suivante · RG-VAL-08])
  i -- moins de 42 --> l([Redouble])
```
