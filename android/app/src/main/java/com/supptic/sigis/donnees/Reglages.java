package com.supptic.sigis.donnees;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;

import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatDelegate;

import java.util.Locale;

/**
 * Réglages mémorisés sur le téléphone (SharedPreferences) : adresse du serveur,
 * jetons JWT et thème choisi.
 */
public final class Reglages {

    /** Adresse spéciale qui active les réponses simulées (version de développement seulement). */
    public static final String ADRESSE_SIMULATION = "simulation";

    public static final String THEME_CLAIR = "clair";
    public static final String THEME_SOMBRE = "sombre";
    public static final String THEME_SYSTEME = "systeme";

    private static final String FICHIER = "sigis_reglages";
    private static final String CLE_SERVEUR = "serveur";
    private static final String CLE_ACCES = "jeton_acces";
    private static final String CLE_RAFRAICHISSEMENT = "jeton_rafraichissement";
    private static final String CLE_THEME = "theme";

    private static Reglages instance;

    private final SharedPreferences prefs;
    private final boolean debogable;

    private Reglages(Context contexte) {
        Context app = contexte.getApplicationContext();
        prefs = app.getSharedPreferences(FICHIER, Context.MODE_PRIVATE);
        debogable = (app.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    }

    public static synchronized Reglages de(Context contexte) {
        if (instance == null) {
            instance = new Reglages(contexte);
        }
        return instance;
    }

    // --- Serveur -------------------------------------------------------------------------

    /** Adresse telle que saisie (ex. « 192.168.1.20 » ou « 192.168.1.20:8000 »), ou null. */
    @Nullable
    public String serveur() {
        return prefs.getString(CLE_SERVEUR, null);
    }

    public void enregistrerServeur(String adresse) {
        prefs.edit().putString(CLE_SERVEUR, adresse).apply();
    }

    /** La simulation n'est possible que dans une version debogable (désactivée par défaut). */
    public boolean simulationPermise() {
        return debogable;
    }

    public boolean enSimulation() {
        return debogable && ADRESSE_SIMULATION.equals(serveur());
    }

    /** Base de l'API : http://&lt;adresse&gt;/api/v1/ */
    public String urlBase() {
        if (enSimulation()) {
            return "http://simulation.invalid/api/v1/";
        }
        return "http://" + serveur() + "/api/v1/";
    }

    /**
     * Nettoie une adresse saisie : retire « http:// », la barre finale et « /api/v1 ».
     * Renvoie null si l'adresse est vide.
     */
    @Nullable
    public static String normaliserAdresse(@Nullable String saisie) {
        if (saisie == null) return null;
        String a = saisie.trim();
        String bas = a.toLowerCase(Locale.ROOT);
        if (bas.startsWith("http://")) a = a.substring(7);
        else if (bas.startsWith("https://")) a = a.substring(8);
        while (a.endsWith("/")) a = a.substring(0, a.length() - 1);
        if (a.toLowerCase(Locale.ROOT).endsWith("/api/v1")) a = a.substring(0, a.length() - 7);
        while (a.endsWith("/")) a = a.substring(0, a.length() - 1);
        return a.isEmpty() ? null : a;
    }

    /** Vrai pour localhost, 127.x.x.x, ::1 : jamais utilisables depuis le téléphone. */
    public static boolean estLocale(String adresse) {
        String hote = adresse.toLowerCase(Locale.ROOT);
        int deuxPoints = hote.lastIndexOf(':');
        if (deuxPoints > 0 && hote.indexOf(':') == deuxPoints) hote = hote.substring(0, deuxPoints);
        return hote.equals("localhost") || hote.startsWith("127.") || hote.equals("[::1]")
                || hote.equals("::1") || hote.equals("0.0.0.0");
    }

    /** Hôte (lettres, chiffres, points, tirets), port facultatif de 1 à 65535. */
    public static boolean estValide(String adresse) {
        if (!adresse.matches("[A-Za-z0-9](?:[A-Za-z0-9.\\-]*[A-Za-z0-9])?(:[0-9]{1,5})?")) return false;
        int deuxPoints = adresse.indexOf(':');
        if (deuxPoints < 0) return true;
        int port = Integer.parseInt(adresse.substring(deuxPoints + 1));
        return port >= 1 && port <= 65535;
    }

    // --- Jetons JWT -------------------------------------------------------------------------

    @Nullable
    public String jetonAcces() {
        return prefs.getString(CLE_ACCES, null);
    }

    @Nullable
    public String jetonRafraichissement() {
        return prefs.getString(CLE_RAFRAICHISSEMENT, null);
    }

    public boolean estConnecte() {
        return jetonAcces() != null;
    }

    public void enregistrerJetons(String acces, @Nullable String rafraichissement) {
        SharedPreferences.Editor e = prefs.edit().putString(CLE_ACCES, acces);
        if (rafraichissement != null) {
            e.putString(CLE_RAFRAICHISSEMENT, rafraichissement);
        }
        e.commit(); // écriture immédiate : utilisée par le rafraîchissement, hors du fil principal
    }

    public void effacerJetons() {
        prefs.edit().remove(CLE_ACCES).remove(CLE_RAFRAICHISSEMENT).commit();
    }

    // --- Thème ------------------------------------------------------------------------------

    public String theme() {
        return prefs.getString(CLE_THEME, THEME_SYSTEME);
    }

    public void enregistrerTheme(String theme) {
        prefs.edit().putString(CLE_THEME, theme).apply();
        appliquerTheme();
    }

    public void appliquerTheme() {
        int mode;
        switch (theme()) {
            case THEME_CLAIR:
                mode = AppCompatDelegate.MODE_NIGHT_NO;
                break;
            case THEME_SOMBRE:
                mode = AppCompatDelegate.MODE_NIGHT_YES;
                break;
            default:
                mode = AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM;
        }
        AppCompatDelegate.setDefaultNightMode(mode);
    }
}
