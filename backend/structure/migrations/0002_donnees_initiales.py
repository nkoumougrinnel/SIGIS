"""Spécialités et paramètres provisoires (référentiel, parties 4 et 6).

Valeurs provisoires du référentiel V2.0, partie 6 : modifiables ensuite par
l'administrateur (PATCH /parametres/) sans toucher au code.
"""
from django.db import migrations

SPECIALITES = [
    ("TC", "Tronc commun"),
    ("IR", "Informatique et Réseaux"),
    ("RC", "Radiocommunications"),
    ("RT", "Réseaux et Télécoms"),
]

PARAMETRES = {
    "note_eliminatoire": "7",  # RG-VAL-04, « à fournir »
    "note_minimale_ec": "10",  # RG-VAL-03, « à fournir »
    "credits_semestre": "30",
    "credits_annee": "60",  # RG-VAL-07 : Admis
    "credits_passage": "42",  # RG-VAL-07 : Admis avec dette à partir de 42
    "pieces_formats": "PDF,JPG,PNG",  # « à fournir »
    "pieces_taille_max_mo": "5",  # « à fournir »
}


def creer(apps, schema_editor):
    Specialite = apps.get_model("structure", "Specialite")
    Parametre = apps.get_model("structure", "Parametre")
    for code, nom in SPECIALITES:
        Specialite.objects.get_or_create(code=code, defaults={"nom": nom})
    for cle, valeur in PARAMETRES.items():
        Parametre.objects.get_or_create(cle=cle, defaults={"valeur": valeur})


class Migration(migrations.Migration):
    dependencies = [("structure", "0001_initial")]

    operations = [migrations.RunPython(creer, migrations.RunPython.noop)]
