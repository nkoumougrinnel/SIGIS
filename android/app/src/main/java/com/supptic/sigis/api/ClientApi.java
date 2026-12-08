package com.supptic.sigis.api;

import android.content.Context;

import androidx.annotation.Nullable;

import com.supptic.sigis.donnees.Reglages;
import com.supptic.sigis.modeles.DemandeRafraichissement;
import com.supptic.sigis.modeles.ReponseRafraichissement;

import java.io.IOException;
import java.util.concurrent.TimeUnit;

import okhttp3.Authenticator;
import okhttp3.Interceptor;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.Route;
import retrofit2.Retrofit;
import retrofit2.converter.gson.GsonConverterFactory;

/**
 * Fabrique le client Retrofit pour l'adresse de serveur mémorisée.
 * <ul>
 *   <li>Ajoute « Authorization: Bearer &lt;access&gt; » à chaque requête authentifiée.</li>
 *   <li>Sur un 401, renouvelle le jeton d'accès avec le jeton de rafraîchissement et rejoue
 *       la requête une fois ; si c'est impossible, efface les jetons (l'écran revient alors à la
 *       connexion).</li>
 *   <li>Adresse « simulation » (version de développement) : réponses simulées locales.</li>
 * </ul>
 */
public final class ClientApi {

    private static final String ENTETE_AUTORISATION = "Authorization";

    private static ApiSigis api;
    private static String urlCourante;

    private ClientApi() {
    }

    /** Client pour l'adresse actuelle ; reconstruit si l'adresse a changé. */
    public static synchronized ApiSigis api(Context contexte) {
        Reglages reglages = Reglages.de(contexte);
        String url = reglages.urlBase();
        if (api == null || !url.equals(urlCourante)) {
            api = construire(contexte.getApplicationContext(), reglages, url, true);
            urlCourante = url;
        }
        return api;
    }

    private static ApiSigis construire(Context app, Reglages reglages, String url, boolean authentifie) {
        // Délais courts pour un réseau local : au-delà, « Impossible de joindre le serveur ».
        OkHttpClient.Builder http = new OkHttpClient.Builder()
                .connectTimeout(8, TimeUnit.SECONDS)
                .readTimeout(20, TimeUnit.SECONDS)
                .writeTimeout(20, TimeUnit.SECONDS)
                .callTimeout(30, TimeUnit.SECONDS);
        if (authentifie) {
            http.addInterceptor(new IntercepteurJeton(reglages));
            http.authenticator(new Rafraichisseur(app, reglages));
        }
        if (reglages.enSimulation()) {
            // Placé en dernier : il reçoit la requête avec son en-tête Authorization.
            http.addInterceptor(new IntercepteurSimulation(app));
        }
        return new Retrofit.Builder()
                .baseUrl(url)
                .client(http.build())
                .addConverterFactory(GsonConverterFactory.create())
                .build()
                .create(ApiSigis.class);
    }

    /** Ajoute le jeton d'accès, sauf sur les routes publiques d'authentification. */
    private static final class IntercepteurJeton implements Interceptor {
        private final Reglages reglages;

        IntercepteurJeton(Reglages reglages) {
            this.reglages = reglages;
        }

        @Override
        public Response intercept(Chain chaine) throws IOException {
            Request requete = chaine.request();
            String chemin = requete.url().encodedPath();
            String acces = reglages.jetonAcces();
            if (acces == null || chemin.endsWith("/auth/token/") || chemin.endsWith("/auth/token/refresh/")) {
                return chaine.proceed(requete);
            }
            return chaine.proceed(requete.newBuilder()
                    .header(ENTETE_AUTORISATION, "Bearer " + acces)
                    .build());
        }
    }

    /** Sur un 401 : POST /auth/token/refresh/, puis nouvel essai avec le nouveau jeton. */
    private static final class Rafraichisseur implements Authenticator {
        private final Context app;
        private final Reglages reglages;

        Rafraichisseur(Context app, Reglages reglages) {
            this.app = app;
            this.reglages = reglages;
        }

        @Nullable
        @Override
        public Request authenticate(@Nullable Route route, Response reponse) throws IOException {
            Request requete = reponse.request();
            String envoye = requete.header(ENTETE_AUTORISATION);
            if (envoye == null || reponse.priorResponse() != null) {
                // Connexion refusée, ou nouvel essai déjà tenté : on abandonne.
                return null;
            }
            synchronized (ClientApi.class) {
                String acces = reglages.jetonAcces();
                if (acces != null && !envoye.equals("Bearer " + acces)) {
                    // Un autre appel a déjà renouvelé le jeton entre-temps.
                    return requete.newBuilder().header(ENTETE_AUTORISATION, "Bearer " + acces).build();
                }
                String refresh = reglages.jetonRafraichissement();
                if (refresh == null) {
                    reglages.effacerJetons();
                    return null;
                }
                ApiSigis sansJeton = construire(app, reglages, reglages.urlBase(), false);
                retrofit2.Response<ReponseRafraichissement> r =
                        sansJeton.rafraichir(new DemandeRafraichissement(refresh)).execute();
                if (!r.isSuccessful() || r.body() == null || r.body().access == null) {
                    // Jeton de rafraîchissement expiré (1 jour) : retour à la connexion.
                    reglages.effacerJetons();
                    return null;
                }
                reglages.enregistrerJetons(r.body().access, r.body().refresh);
                return requete.newBuilder()
                        .header(ENTETE_AUTORISATION, "Bearer " + r.body().access)
                        .build();
            }
        }
    }
}
