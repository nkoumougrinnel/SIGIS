"""Relevé de notes et attestation de scolarité en PDF (F14, F23, RG-REL-01 à 03).

Gabarit commun A4 (docs/design-system/README.md, « Documents PDF ») : en-tête avec le logo
et le nom de l'établissement à gauche, titre à droite ; bloc d'identité ; corps ; pied avec
la date d'édition et la mention « Document généré par SIGIS, sans valeur officielle ».
Noir et blanc : Inter 10 à 11 pt, filets gris fins, aucun aplat de couleur. Jamais stocké.
"""
from io import BytesIO
from pathlib import Path

from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

POLICES = Path(__file__).resolve().parent / "polices"
ETABLISSEMENT = "SUP'PTIC · cycle ITT"
MENTION = "Document généré par SIGIS, sans valeur officielle"
MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]
FILET = colors.HexColor("#9A9A9A")
# Logo thème clair (docs/design-system/logos/logo-theme-clair.svg) traduit en niveaux de gris.
GRIS_FONCE, GRIS_CLAIR = colors.HexColor("#3A3A3A"), colors.HexColor("#B5B5B5")


def _polices():
    if "Inter" not in pdfmetrics.getRegisteredFontNames():
        pdfmetrics.registerFont(TTFont("Inter", str(POLICES / "inter_regular.ttf")))
        pdfmetrics.registerFont(TTFont("Inter-Bold", str(POLICES / "inter_bold.ttf")))
        pdfmetrics.registerFontFamily("Inter", normal="Inter", bold="Inter-Bold", italic="Inter", boldItalic="Inter-Bold")


def _styles():
    _polices()
    return {
        "texte": ParagraphStyle("texte", fontName="Inter", fontSize=10, leading=14),
        "petit": ParagraphStyle("petit", fontName="Inter", fontSize=9, leading=12),
        "gras": ParagraphStyle("gras", fontName="Inter-Bold", fontSize=10, leading=14),
        "titre": ParagraphStyle("titre", fontName="Inter-Bold", fontSize=11, leading=14, alignment=TA_RIGHT),
        "paragraphe": ParagraphStyle("paragraphe", fontName="Inter", fontSize=11, leading=17),
    }


def date_fr(valeur):
    """« 7 déc. 2026 » (design system, « Ton et rédaction »)."""
    return f"{valeur.day} {MOIS[valeur.month - 1]} {valeur.year}"


def note_fr(valeur):
    """« 13,20 » ; tiret si non disponible."""
    return "—" if valeur is None else f"{valeur:.2f}".replace(".", ",")


def _logo(canvas, x, y, hauteur):
    """Mortier posé sur un serveur, puis « SIGIS » (forme du logo thème clair, viewBox 690 × 300)."""
    e = hauteur / 300
    canvas.saveState()
    canvas.translate(x, y + hauteur)
    canvas.scale(e, -e)  # repère SVG : y vers le bas
    canvas.translate(22, 22)
    canvas.setFillColor(GRIS_FONCE)
    canvas.roundRect(60, 130, 136, 42, 11, stroke=0, fill=1)
    canvas.roundRect(60, 182, 136, 42, 11, stroke=0, fill=1)
    canvas.setFillColor(colors.white)
    canvas.circle(84, 151, 8, stroke=0, fill=1)
    canvas.circle(84, 203, 8, stroke=0, fill=1)
    canvas.setFillColor(GRIS_CLAIR)
    canvas.roundRect(142, 147, 36, 8, 4, stroke=0, fill=1)
    canvas.roundRect(142, 199, 36, 8, 4, stroke=0, fill=1)
    canvas.rect(90, 96, 76, 34, stroke=0, fill=1)
    chemin = canvas.beginPath()
    for i, (px, py) in enumerate([(30, 86), (128, 50), (226, 86), (128, 122)]):
        chemin.moveTo(px, py) if i == 0 else chemin.lineTo(px, py)
    chemin.close()
    canvas.setFillColor(GRIS_FONCE)
    canvas.drawPath(chemin, stroke=0, fill=1)
    canvas.setStrokeColor(GRIS_CLAIR)
    canvas.setLineWidth(7)
    canvas.setLineCap(1)
    canvas.setLineJoin(1)
    gland = canvas.beginPath()
    gland.moveTo(128, 86)
    gland.lineTo(210, 98)
    gland.lineTo(210, 132)
    canvas.drawPath(gland, stroke=1, fill=0)
    canvas.setFillColor(GRIS_CLAIR)
    canvas.circle(210, 138, 10, stroke=0, fill=1)
    canvas.restoreState()
    canvas.saveState()
    canvas.setFillColor(GRIS_FONCE)
    canvas.setFont("Inter-Bold", 138 * e)
    canvas.drawString(x + 280 * e, y + hauteur - 198 * e, "SIGIS")
    canvas.restoreState()


def _gabarit(titre):
    """Fonction de page : en-tête et pied communs."""

    def dessiner(canvas, doc):
        largeur, hauteur = A4
        marge = doc.leftMargin
        haut = hauteur - 14 * mm
        _logo(canvas, marge, haut - 13 * mm, 13 * mm)
        canvas.setFont("Inter", 9)
        canvas.setFillColor(colors.black)
        canvas.drawString(marge, haut - 17 * mm, ETABLISSEMENT)
        canvas.setFont("Inter-Bold", 11)
        canvas.drawRightString(largeur - marge, haut - 7 * mm, titre)
        canvas.setStrokeColor(FILET)
        canvas.setLineWidth(0.5)
        canvas.line(marge, haut - 20 * mm, largeur - marge, haut - 20 * mm)
        canvas.line(marge, 18 * mm, largeur - marge, 18 * mm)
        canvas.setFont("Inter", 9)
        canvas.drawString(marge, 13 * mm, f"Édité le {date_fr(timezone.localdate())}")
        canvas.drawRightString(largeur - marge, 13 * mm, MENTION)

    return dessiner


def _document(tampon):
    return SimpleDocTemplate(
        tampon, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=42 * mm, bottomMargin=24 * mm
    )


def _identite(styles, etudiant, inscription, lignes_supplementaires, avec_photo):
    utilisateur = etudiant.utilisateur
    lignes = [
        [Paragraph("Nom", styles["petit"]), Paragraph(utilisateur.nom_complet, styles["gras"])],
        [Paragraph("Matricule", styles["petit"]), Paragraph(etudiant.matricule, styles["texte"])],
        [Paragraph("Filière", styles["petit"]), Paragraph(f"ITT · {inscription.specialite.nom} ({inscription.specialite.code})", styles["texte"])],
        [Paragraph("Niveau", styles["petit"]), Paragraph(f"ITT{inscription.niveau}", styles["texte"])],
        [Paragraph("Année académique", styles["petit"]), Paragraph(inscription.annee.libelle, styles["texte"])],
        *lignes_supplementaires,
    ]
    bloc = Table(lignes, colWidths=[38 * mm, 98 * mm], hAlign="LEFT")
    bloc.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("BOTTOMPADDING", (0, 0), (-1, -1), 2)]))
    if not avec_photo:
        return bloc
    # RG-REL-02 : photo. Tant que la fiche n'en a pas, un cadre vide « Photo ».
    photo = Paragraph("Photo", ParagraphStyle("photo", parent=styles["petit"], alignment=1, textColor=FILET))
    if etudiant.photo:
        try:
            from reportlab.platypus import Image

            photo = Image(etudiant.photo.path, width=28 * mm, height=35 * mm)
        except (OSError, ValueError):
            pass
    cadre = Table([[photo]], colWidths=[30 * mm], rowHeights=[37 * mm])
    cadre.setStyle(TableStyle([("BOX", (0, 0), (-1, -1), 0.5, FILET), ("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("ALIGN", (0, 0), (-1, -1), "CENTER")]))
    ensemble = Table([[bloc, cadre]], colWidths=[140 * mm, 34 * mm], hAlign="LEFT")
    ensemble.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
    return ensemble


TYPES = [("CC", "CC"), ("TP", "TP"), ("SN", "SN"), ("RATTRAPAGE", "Ratt."), ("NOTE", "Note")]


def _note_composante(ec, type_):
    note = ec["notes"].get(type_)
    if note is None:
        return ""
    return "ABS" if note["absent"] else note_fr(note["valeur"])


def releve(etudiant, inscription, resultats):
    """Relevé d'un semestre à partir des seules notes publiées (RG-REL-01, RG-REL-02)."""
    styles = _styles()
    tampon = BytesIO()
    doc = _document(tampon)
    decision = dict(inscription.Decision.choices).get(inscription.decision, "Non encore prononcée")
    histoire = [
        _identite(
            styles,
            etudiant,
            inscription,
            [[Paragraph("Semestre", styles["petit"]), Paragraph(f"Semestre {resultats['semestre']}", styles["texte"])]],
            avec_photo=True,
        ),
        Spacer(1, 6 * mm),
    ]
    entete = ["EC", "Intitulé", *[libelle for _, libelle in TYPES], "Moyenne", "Crédits"]
    lignes = [entete]
    style = [
        ("FONTNAME", (0, 0), (-1, -1), "Inter"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("FONTNAME", (0, 0), (-1, 0), "Inter-Bold"),
        ("LINEBELOW", (0, 0), (-1, 0), 0.5, FILET),
        ("ALIGN", (2, 0), (-1, -1), "RIGHT"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]
    for ue in resultats["ues"]:
        statut = "validée" if ue["validee"] else ("non validée" if ue["validee"] is False else "incomplète")
        ligne_ue = len(lignes)
        lignes.append(
            [f"UE {ue['code']}", f"validée à {note_fr(ue['valide_a'])} · {statut}", *[""] * len(TYPES), note_fr(ue["moyenne"]), f"{ue['credits_acquis']} / {ue['credits']}"]
        )
        style += [
            ("FONTNAME", (0, ligne_ue), (-1, ligne_ue), "Inter-Bold"),
            ("LINEABOVE", (0, ligne_ue), (-1, ligne_ue), 0.5, FILET),
        ]
        for ec in ue["ecs"]:
            intitule = ec["intitule"] + (" (dette)" if ec["en_dette"] else "") + (" · rattrapage" if ec["rattrapage"] else "")
            lignes.append(
                [ec["code"], Paragraph(intitule, styles["petit"]), *[_note_composante(ec, t) for t, _ in TYPES], note_fr(ec["moyenne"]), ""]
            )
    tableau = Table(lignes, colWidths=[16 * mm, 62 * mm, 12 * mm, 12 * mm, 12 * mm, 12 * mm, 12 * mm, 17 * mm, 17 * mm], repeatRows=1)
    tableau.setStyle(TableStyle(style))
    histoire += [tableau, Spacer(1, 6 * mm)]
    non_validees = [f"UE {ue['code']}" for ue in resultats["ues"] if ue["validee"] is False]
    histoire += [
        Paragraph(f"Moyenne du semestre : {note_fr(resultats['moyenne'])} / 20", styles["gras"]),
        Paragraph(f"Total des crédits : {resultats['credits']['acquis']} / {resultats['credits']['total']} crédits", styles["texte"]),
        Paragraph("UE en dette : " + (", ".join(non_validees) if non_validees else "aucune"), styles["texte"]),
        Paragraph(f"Décision : {decision}", styles["texte"]),
    ]
    doc.build(histoire, onFirstPage=_gabarit("Relevé de notes"), onLaterPages=_gabarit("Relevé de notes"))
    return tampon.getvalue()


def attestation(etudiant, inscription):
    """Attestation de scolarité pour une inscription validée (F23)."""
    styles = _styles()
    tampon = BytesIO()
    doc = _document(tampon)
    utilisateur = etudiant.utilisateur
    texte = (
        f"La scolarité de SUP'PTIC atteste que <b>{utilisateur.nom_complet}</b>, matricule {etudiant.matricule}, "
        f"né(e) le {date_fr(etudiant.date_naissance)}, est inscrit(e) pour l'année académique "
        f"{inscription.annee.libelle} en ITT{inscription.niveau}, {inscription.specialite.nom}."
    )
    histoire = [
        _identite(styles, etudiant, inscription, [], avec_photo=False),
        Spacer(1, 12 * mm),
        Paragraph(texte, styles["paragraphe"]),
    ]
    doc.build(histoire, onFirstPage=_gabarit("Attestation de scolarité"), onLaterPages=_gabarit("Attestation de scolarité"))
    return tampon.getvalue()
