package com.supptic.sigis.api;

import android.content.Context;

import androidx.annotation.Nullable;

import com.google.gson.Gson;
import com.google.gson.JsonParseException;
import com.google.gson.stream.MalformedJsonException;
import com.supptic.sigis.R;
import com.supptic.sigis.donnees.Reglages;
import com.supptic.sigis.modeles.CorpsErreur;

import java.io.EOFException;
import java.util.List;
import java.util.Locale;

import okhttp3.MediaType;
import okhttp3.ResponseBody;

/**
 * Erreur d'un appel à l'API, classée pour l'affichage (réseau, 401, 403, autre).
 * Ne lève jamais d'exception : toute réponse inattendue (page HTML, corps vide, autre type de
 * contenu) donne un message clair qui renvoie à l'adresse du serveur.
 */
public final class ErreurApi {

    public enum Type { RESEAU, NON_AUTHENTIFIE, INTERDIT, INTROUVABLE, CONFLIT, INVALIDE, ILLISIBLE, AUTRE }

    public final Type type;
    public final int statut;
    /** Message prêt à afficher, en français. */
    public final String message;
    /** Corps {code, detail, erreurs} si le serveur l'a renvoyé. */
    @Nullable
    public final CorpsErreur corps;

    private ErreurApi(Type type, int statut, String message, @Nullable CorpsErreur corps) {
        this.type = type;
        this.statut = statut;
        this.message = message;
        this.corps = corps;
    }

    /** Première erreur d'un champ ({@code erreurs.champ[0]}), ou null. */
    @Nullable
    public String erreurChamp(String champ) {
        if (corps == null || corps.erreurs == null) return null;
        List<String> l = corps.erreurs.get(champ);
        return l == null || l.isEmpty() ? null : l.get(0);
    }

    /** Réponse HTTP en erreur (4xx, 5xx). */
    public static ErreurApi depuisReponse(Context c, retrofit2.Response<?> reponse) {
        int statut = reponse.code();
        CorpsErreur corps = lireCorps(reponse.errorBody());
        String detail = corps != null && corps.detail != null && !corps.detail.trim().isEmpty()
                ? corps.detail : null;

        if (statut == 403 && corps != null) {
            return new ErreurApi(Type.INTERDIT, statut, c.getString(R.string.erreur_interdit), corps);
        }
        if (detail == null) {
            // Pas une réponse de l'API SIGIS (ex. page HTML « Bad Request (400) » de Django
            // quand ALLOWED_HOSTS ne contient pas l'adresse, ou autre serveur web).
            Type type = statut == 401 ? Type.NON_AUTHENTIFIE : Type.ILLISIBLE;
            String message = statut == 401 && corps != null ? c.getString(R.string.session_expiree)
                    : c.getString(R.string.erreur_serveur_refus, adresse(c), statut);
            return new ErreurApi(type, statut, message, corps);
        }
        Type type;
        switch (statut) {
            case 401:
                type = Type.NON_AUTHENTIFIE;
                break;
            case 403:
                type = Type.INTERDIT;
                break;
            case 404:
                type = Type.INTROUVABLE;
                break;
            case 409:
                type = Type.CONFLIT;
                break;
            case 400:
                type = Type.INVALIDE;
                break;
            default:
                type = Type.AUTRE;
        }
        return new ErreurApi(type, statut, detail, corps);
    }

    /**
     * Échec sans réponse exploitable : réseau (délai dépassé, hôte injoignable) ou réponse
     * illisible (HTML ou JSON invalide à la place du JSON attendu).
     */
    public static ErreurApi depuisException(Context c, Throwable t) {
        if (estIllisible(t)) {
            return illisible(c);
        }
        // SocketTimeoutException, InterruptedIOException (délai global), ConnectException,
        // UnknownHostException, NoRouteToHostException… : serveur injoignable.
        return new ErreurApi(Type.RESEAU, 0, c.getString(R.string.erreur_reseau, adresse(c)), null);
    }

    /** Réponse 2xx dont le contenu n'est pas celui attendu. */
    public static ErreurApi illisible(Context c) {
        return new ErreurApi(Type.ILLISIBLE, 0, c.getString(R.string.erreur_reponse_illisible, adresse(c)), null);
    }

    /** Pour les cas sans réponse HTTP (écriture du fichier, etc.). */
    public static ErreurApi locale(String message) {
        return new ErreurApi(Type.AUTRE, 0, message, null);
    }

    private static boolean estIllisible(Throwable t) {
        for (Throwable e = t; e != null; e = e.getCause()) {
            // MalformedJsonException et EOFException sont des IOException : à tester avant le réseau.
            if (e instanceof JsonParseException || e instanceof MalformedJsonException
                    || e instanceof IllegalStateException || e instanceof EOFException
                    || e instanceof NumberFormatException || e instanceof ClassCastException) {
                return true;
            }
            if (e.getCause() == e) break;
        }
        return false;
    }

    private static String adresse(Context c) {
        Reglages r = Reglages.de(c);
        if (r.enSimulation()) return Reglages.ADRESSE_SIMULATION;
        String s = r.serveur();
        return s == null ? "" : s;
    }

    /** Corps {code, detail, erreurs} si c'est du JSON de l'API, sinon null (jamais d'exception). */
    @Nullable
    private static CorpsErreur lireCorps(@Nullable ResponseBody corps) {
        if (corps == null) return null;
        try {
            MediaType type = corps.contentType();
            if (type == null || !type.subtype().toLowerCase(Locale.ROOT).contains("json")) {
                return null;
            }
            return new Gson().fromJson(corps.charStream(), CorpsErreur.class);
        } catch (RuntimeException e) {
            return null;
        } finally {
            corps.close();
        }
    }
}
