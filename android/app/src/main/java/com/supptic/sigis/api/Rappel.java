package com.supptic.sigis.api;

import android.content.Context;

import androidx.annotation.NonNull;

import retrofit2.Call;
import retrofit2.Callback;
import retrofit2.Response;

/**
 * Callback Retrofit simplifié : un succès avec le corps, ou une {@link ErreurApi} lisible.
 * Toute issue (erreur HTTP, exception réseau, JSON illisible) aboutit à {@link #echec} :
 * l'écran peut toujours sortir de son état de chargement.
 */
public abstract class Rappel<T> implements Callback<T> {

    private final Context app;

    protected Rappel(Context contexte) {
        this.app = contexte.getApplicationContext();
    }

    public abstract void succes(T corps);

    public abstract void echec(ErreurApi erreur);

    @Override
    public final void onResponse(@NonNull Call<T> appel, @NonNull Response<T> reponse) {
        if (appel.isCanceled()) return;
        if (!reponse.isSuccessful()) {
            echec(ErreurApi.depuisReponse(app, reponse));
            return;
        }
        try {
            succes(reponse.body());
        } catch (RuntimeException e) {
            // Corps 2xx incomplet ou inattendu (champ manquant…) : message clair, pas de plantage.
            echec(ErreurApi.illisible(app));
        }
    }

    @Override
    public final void onFailure(@NonNull Call<T> appel, @NonNull Throwable t) {
        if (appel.isCanceled()) return;
        echec(ErreurApi.depuisException(app, t));
    }
}
