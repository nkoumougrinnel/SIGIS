package com.supptic.sigis.ui;

import android.view.View;
import android.widget.ImageView;
import android.widget.TextView;

import androidx.annotation.DrawableRes;
import androidx.annotation.Nullable;

import com.google.android.material.button.MaterialButton;
import com.google.android.material.progressindicator.CircularProgressIndicator;
import com.supptic.sigis.R;
import com.supptic.sigis.api.ErreurApi;

/**
 * États d'un écran (layout vue_etat.xml) : chargement, vide, erreur (réseau, 403, autre),
 * ou contenu affiché. Le 401 est traité par l'activité (retour à la connexion).
 */
public final class VueEtat {

    private final View racine;
    private final View contenu;
    private final CircularProgressIndicator chargement;
    private final ImageView icone;
    private final TextView titre;
    private final TextView message;
    private final MaterialButton reessayer;
    private final MaterialButton deconnecter;

    public VueEtat(View racineEtat, View contenu) {
        this.racine = racineEtat;
        this.contenu = contenu;
        chargement = racineEtat.findViewById(R.id.etat_chargement);
        icone = racineEtat.findViewById(R.id.etat_icone);
        titre = racineEtat.findViewById(R.id.etat_titre);
        message = racineEtat.findViewById(R.id.etat_message);
        reessayer = racineEtat.findViewById(R.id.etat_reessayer);
        deconnecter = racineEtat.findViewById(R.id.etat_deconnecter);
    }

    public void chargement() {
        contenu.setVisibility(View.GONE);
        racine.setVisibility(View.VISIBLE);
        chargement.setVisibility(View.VISIBLE);
        icone.setVisibility(View.GONE);
        titre.setVisibility(View.GONE);
        message.setText(R.string.chargement);
        message.setVisibility(View.VISIBLE);
        reessayer.setVisibility(View.GONE);
        deconnecter.setVisibility(View.GONE);
    }

    public void contenu() {
        racine.setVisibility(View.GONE);
        contenu.setVisibility(View.VISIBLE);
    }

    public void vide(CharSequence titreTexte, CharSequence messageTexte) {
        afficher(R.drawable.ic_vide, titreTexte, messageTexte, null, null);
    }

    /**
     * @param surReessayer action du bouton « Réessayer » (erreurs réseau et autres)
     * @param surDeconnecter action du bouton « Se déconnecter » (403 : compte qui n'est pas étudiant)
     */
    public void erreur(ErreurApi e, Runnable surReessayer, Runnable surDeconnecter) {
        if (e.type == ErreurApi.Type.INTERDIT) {
            afficher(R.drawable.ic_verrou, null, e.message, null, surDeconnecter);
        } else if (e.type == ErreurApi.Type.RESEAU) {
            afficher(R.drawable.ic_hors_ligne, null, e.message, surReessayer, null);
        } else {
            afficher(R.drawable.ic_alerte, null, e.message, surReessayer, null);
        }
    }

    private void afficher(@DrawableRes int iconeRes, @Nullable CharSequence titreTexte, CharSequence messageTexte,
                          @Nullable Runnable surReessayer, @Nullable Runnable surDeconnecter) {
        contenu.setVisibility(View.GONE);
        racine.setVisibility(View.VISIBLE);
        chargement.setVisibility(View.GONE);
        icone.setImageResource(iconeRes);
        icone.setVisibility(View.VISIBLE);
        titre.setText(titreTexte);
        titre.setVisibility(titreTexte == null ? View.GONE : View.VISIBLE);
        message.setText(messageTexte);
        message.setVisibility(View.VISIBLE);
        reessayer.setVisibility(surReessayer == null ? View.GONE : View.VISIBLE);
        reessayer.setOnClickListener(surReessayer == null ? null : v -> surReessayer.run());
        deconnecter.setVisibility(surDeconnecter == null ? View.GONE : View.VISIBLE);
        deconnecter.setOnClickListener(surDeconnecter == null ? null : v -> surDeconnecter.run());
    }
}
