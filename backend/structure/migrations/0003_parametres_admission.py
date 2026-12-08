"""Paramètres de l'admission (lot 3).

- pieces_obligatoires : liste « à fournir » (référentiel, partie 10) ; valeur provisoire
  reprise de la maquette Examen-dossiers et de docs/uml/04-etats.md (« 4 pièces conformes »).
- matricule_lettre : la règle de la lettre n'est pas fixée (référentiel, partie 6) ;
  « T » est la lettre la plus fréquente des exemples (26T015, 25T014, 24T049).
"""
from django.db import migrations

PARAMETRES = {
    "pieces_obligatoires": "PIECE_IDENTITE,ACTE_NAISSANCE,DIPLOME,PHOTO",
    "matricule_lettre": "T",
}


def creer(apps, schema_editor):
    Parametre = apps.get_model("structure", "Parametre")
    for cle, valeur in PARAMETRES.items():
        Parametre.objects.get_or_create(cle=cle, defaults={"valeur": valeur})


class Migration(migrations.Migration):
    dependencies = [("structure", "0002_donnees_initiales")]

    operations = [migrations.RunPython(creer, migrations.RunPython.noop)]
