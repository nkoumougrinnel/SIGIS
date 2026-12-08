package com.supptic.sigis.ui;

import android.content.Context;
import android.view.LayoutInflater;
import android.view.View;
import android.widget.TextView;

import androidx.appcompat.app.AlertDialog;

import com.google.android.material.dialog.MaterialAlertDialogBuilder;
import com.google.android.material.textfield.TextInputEditText;
import com.google.android.material.textfield.TextInputLayout;
import com.supptic.sigis.R;
import com.supptic.sigis.donnees.Reglages;

/** Fenêtre « Adresse du serveur » : jamais localhost, adresse IP du PC serveur sur le réseau local. */
public final class DialogueServeur {

    private DialogueServeur() {
    }

    /**
     * @param avertissement texte affiché en plus (ex. « Changer de serveur vous déconnecte. »), ou null
     * @param apres         appelé après l'enregistrement d'une adresse valide
     */
    public static void afficher(Context contexte, CharSequence avertissement, Runnable apres) {
        Reglages reglages = Reglages.de(contexte);
        View vue = LayoutInflater.from(contexte).inflate(R.layout.dialogue_serveur, null, false);
        TextInputLayout champ = vue.findViewById(R.id.serveur_champ);
        TextInputEditText saisie = vue.findViewById(R.id.serveur_saisie);
        TextView aideSimulation = vue.findViewById(R.id.serveur_aide_simulation);
        TextView texteAvertissement = vue.findViewById(R.id.serveur_avertissement);

        saisie.setText(reglages.serveur());
        aideSimulation.setVisibility(reglages.simulationPermise() ? View.VISIBLE : View.GONE);
        texteAvertissement.setText(avertissement);
        texteAvertissement.setVisibility(avertissement == null ? View.GONE : View.VISIBLE);

        AlertDialog dialogue = new MaterialAlertDialogBuilder(contexte)
                .setTitle(R.string.serveur_titre)
                .setView(vue)
                .setNegativeButton(R.string.bouton_annuler, null)
                .setPositiveButton(R.string.bouton_enregistrer, null)
                .create();
        dialogue.setOnShowListener(d -> dialogue.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(b -> {
            String adresse = Reglages.normaliserAdresse(
                    saisie.getText() == null ? null : saisie.getText().toString());
            Integer erreur = verifier(reglages, adresse);
            if (erreur != null) {
                champ.setError(contexte.getString(erreur));
                return;
            }
            reglages.enregistrerServeur(adresse);
            dialogue.dismiss();
            apres.run();
        }));
        dialogue.show();
    }

    /** Identifiant du message d'erreur, ou null si l'adresse est acceptable. */
    private static Integer verifier(Reglages reglages, String adresse) {
        if (adresse == null) return R.string.erreur_serveur_vide;
        if (Reglages.ADRESSE_SIMULATION.equals(adresse)) {
            return reglages.simulationPermise() ? null : R.string.erreur_simulation_indisponible;
        }
        if (Reglages.estLocale(adresse)) return R.string.erreur_serveur_localhost;
        if (!Reglages.estValide(adresse)) return R.string.erreur_serveur_invalide;
        return null;
    }
}
