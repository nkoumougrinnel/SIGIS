package com.supptic.sigis.ui;

import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;

import androidx.core.content.FileProvider;

import com.supptic.sigis.R;
import com.supptic.sigis.api.ErreurApi;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import okhttp3.ResponseBody;
import retrofit2.Call;
import retrofit2.Response;

/**
 * Télécharge un PDF de l'API (avec le jeton, via le client Retrofit), l'enregistre dans le cache
 * de l'application, puis l'ouvre dans un lecteur PDF par un FileProvider.
 */
public final class Telechargement {

    public interface Suivi {
        void termine();

        void echec(ErreurApi erreur);
    }

    private static final String AUTORITE_SUFFIXE = ".fichiers";
    private static final ExecutorService FIL = Executors.newSingleThreadExecutor();
    private static final Handler PRINCIPAL = new Handler(Looper.getMainLooper());

    private Telechargement() {
    }

    public static void lancer(Context contexte, Call<ResponseBody> appel, String nomFichier, Suivi suivi) {
        Context app = contexte.getApplicationContext();
        FIL.execute(() -> {
            ErreurApi erreur;
            File fichier = null;
            try {
                Response<ResponseBody> reponse = appel.execute();
                if (reponse.isSuccessful() && reponse.body() != null) {
                    fichier = enregistrer(app, reponse.body(), nomFichier);
                    erreur = null;
                } else {
                    erreur = ErreurApi.depuisReponse(app, reponse);
                }
            } catch (EcritureImpossible e) {
                erreur = ErreurApi.locale(app.getString(R.string.erreur_ecriture_pdf));
            } catch (IOException | RuntimeException e) {
                erreur = ErreurApi.depuisException(app, e);
            }
            final File resultat = fichier;
            final ErreurApi finale = erreur;
            PRINCIPAL.post(() -> {
                if (finale != null) {
                    suivi.echec(finale);
                } else {
                    suivi.termine();
                    ouvrir(contexte, resultat, suivi);
                }
            });
        });
    }

    private static final class EcritureImpossible extends IOException {
        EcritureImpossible(Throwable cause) {
            super(cause);
        }
    }

    private static File enregistrer(Context app, ResponseBody corps, String nom) throws IOException {
        // Lecture du flux réseau : une IOException ici est une erreur réseau.
        File dossier = new File(app.getCacheDir(), "documents");
        File fichier = new File(dossier, nom);
        try (InputStream in = corps.byteStream()) {
            OutputStream out;
            try {
                if (!dossier.isDirectory() && !dossier.mkdirs()) throw new IOException("Dossier");
                out = new FileOutputStream(fichier);
            } catch (IOException e) {
                throw new EcritureImpossible(e);
            }
            try (OutputStream o = out) {
                byte[] tampon = new byte[8192];
                int n;
                while ((n = in.read(tampon)) > 0) o.write(tampon, 0, n);
            }
        } finally {
            corps.close();
        }
        return fichier;
    }

    private static void ouvrir(Context contexte, File fichier, Suivi suivi) {
        Uri uri = FileProvider.getUriForFile(contexte,
                contexte.getPackageName() + AUTORITE_SUFFIXE, fichier);
        Intent intent = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/pdf")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            contexte.startActivity(intent);
        } catch (ActivityNotFoundException e) {
            suivi.echec(ErreurApi.locale(contexte.getString(R.string.erreur_aucune_appli_pdf)));
        }
    }
}
