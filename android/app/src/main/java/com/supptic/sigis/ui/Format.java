package com.supptic.sigis.ui;

import androidx.annotation.Nullable;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.Locale;

/**
 * Affichage des nombres et des dates selon docs/design-system/README.md, « Ton et rédaction » :
 * notes « 13,20 », dates « 7 déc. 2026 ». Aucun calcul : on met en forme ce que le serveur envoie.
 */
public final class Format {

    private static final String[] MOIS = {
            "janv.", "févr.", "mars", "avr.", "mai", "juin",
            "juil.", "août", "sept.", "oct.", "nov.", "déc."
    };

    private Format() {
    }

    /** 13.2 → « 13,20 » ; null → null. */
    @Nullable
    public static String note(@Nullable BigDecimal valeur) {
        if (valeur == null) return null;
        DecimalFormatSymbols s = new DecimalFormatSymbols(Locale.FRANCE);
        s.setDecimalSeparator(',');
        DecimalFormat f = new DecimalFormat("0.00", s);
        f.setRoundingMode(RoundingMode.HALF_UP);
        return f.format(valeur);
    }

    /** Valeur sans zéros inutiles : 10.0 → « 10 », 10.5 → « 10,5 » (seuils, notes minimales). */
    @Nullable
    public static String nombre(@Nullable BigDecimal valeur) {
        if (valeur == null) return null;
        BigDecimal v = valeur.stripTrailingZeros();
        if (v.scale() < 0) v = v.setScale(0);
        return v.toPlainString().replace('.', ',');
    }

    /** « ITT1 · A » : cycle ITT (référentiel), niveau et classe envoyés par le serveur. */
    @Nullable
    public static String classe(@Nullable Integer niveau, @Nullable String classe) {
        String n = niveau == null ? null : "ITT" + niveau;
        if (n != null && !vide(classe)) return n + " · " + classe;
        return n != null ? n : (vide(classe) ? null : classe);
    }

    /** « ITT1 · A · 2026-2027 » */
    @Nullable
    public static String contexte(@Nullable Integer niveau, @Nullable String classe, @Nullable String annee) {
        String c = classe(niveau, classe);
        if (c != null && !vide(annee)) return c + " · " + annee;
        return c != null ? c : (vide(annee) ? null : annee);
    }

    /** « 2026-12-07 » (ou un horodatage ISO) → « 7 déc. 2026 » ; texte illisible rendu tel quel. */
    @Nullable
    public static String date(@Nullable String iso) {
        int[] d = lireDate(iso);
        if (d == null) return iso;
        return d[2] + " " + MOIS[d[1] - 1] + " " + d[0];
    }

    /**
     * Période : « du 12 au 16 janv. 2027 » dans un même mois,
     * sinon « du 28 déc. 2026 au 3 janv. 2027 ».
     */
    @Nullable
    public static String periode(@Nullable String debutIso, @Nullable String finIso) {
        int[] a = lireDate(debutIso);
        int[] b = lireDate(finIso);
        if (a == null || b == null) return null;
        if (a[0] == b[0] && a[1] == b[1]) {
            return "du " + a[2] + " au " + b[2] + " " + MOIS[b[1] - 1] + " " + b[0];
        }
        if (a[0] == b[0]) {
            return "du " + a[2] + " " + MOIS[a[1] - 1] + " au " + b[2] + " " + MOIS[b[1] - 1] + " " + b[0];
        }
        return "du " + date(debutIso) + " au " + date(finIso);
    }

    /** {année, mois, jour} ou null. */
    @Nullable
    private static int[] lireDate(@Nullable String iso) {
        if (iso == null || iso.length() < 10) return null;
        try {
            int annee = Integer.parseInt(iso.substring(0, 4));
            int mois = Integer.parseInt(iso.substring(5, 7));
            int jour = Integer.parseInt(iso.substring(8, 10));
            if (mois < 1 || mois > 12 || jour < 1 || jour > 31) return null;
            return new int[]{annee, mois, jour};
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /** Initiales de la forme courte « Prénom NOM » : « Aïcha MBARGA » → « AM ». */
    public static String initiales(@Nullable String nomCourt) {
        if (nomCourt == null) return "";
        StringBuilder sb = new StringBuilder();
        for (String mot : nomCourt.trim().split("\\s+")) {
            if (!mot.isEmpty() && sb.length() < 2) {
                sb.appendCodePoint(mot.codePointAt(0));
            }
        }
        return sb.toString().toUpperCase(Locale.FRANCE);
    }

    public static boolean vide(@Nullable String s) {
        return s == null || s.trim().isEmpty();
    }
}
