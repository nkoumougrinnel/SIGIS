package com.supptic.sigis.ui;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.fragment.app.Fragment;

import com.google.android.material.button.MaterialButtonToggleGroup;
import com.google.android.material.dialog.MaterialAlertDialogBuilder;
import com.google.android.material.textfield.TextInputEditText;
import com.google.android.material.textfield.TextInputLayout;
import com.supptic.sigis.ConnexionActivity;
import com.supptic.sigis.MainActivity;
import com.supptic.sigis.R;
import com.supptic.sigis.api.ClientApi;
import com.supptic.sigis.api.ErreurApi;
import com.supptic.sigis.api.Rappel;
import com.supptic.sigis.donnees.Reglages;
import com.supptic.sigis.modeles.DemandeMotDePasse;
import com.supptic.sigis.modeles.InscriptionCourante;
import com.supptic.sigis.modeles.Moi;

import java.util.ArrayList;
import java.util.List;

import retrofit2.Call;

/**
 * Profil (F01, F16) : identité en lecture seule (GET /auth/moi/), thème, mot de passe
 * (POST /auth/mot-de-passe/), adresse du serveur, déconnexion.
 */
public class ProfilFragment extends Fragment {

    private VueEtat etat;
    private TextView initiales;
    private TextView nom;
    private TextView contexte;
    private TextView alerteMdp;
    private LinearLayout coordonnees;
    private TextView serveur;
    private final List<Call<?>> appels = new ArrayList<>();

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup parent, @Nullable Bundle etatSauve) {
        return inflater.inflate(R.layout.fragment_profil, parent, false);
    }

    @Override
    public void onViewCreated(@NonNull View vue, @Nullable Bundle etatSauve) {
        etat = new VueEtat(vue.findViewById(R.id.etat), vue.findViewById(R.id.profil_contenu));
        initiales = vue.findViewById(R.id.profil_initiales);
        nom = vue.findViewById(R.id.profil_nom);
        contexte = vue.findViewById(R.id.profil_contexte);
        alerteMdp = vue.findViewById(R.id.profil_mdp_provisoire);
        coordonnees = vue.findViewById(R.id.profil_coordonnees);
        serveur = vue.findViewById(R.id.profil_serveur);

        activite().definirEntete(getString(R.string.titre_profil), null);
        brancherTheme(vue.findViewById(R.id.profil_theme));
        vue.findViewById(R.id.profil_mot_de_passe).setOnClickListener(v -> dialogueMotDePasse());
        vue.findViewById(R.id.profil_serveur_modifier).setOnClickListener(v ->
                DialogueServeur.afficher(requireActivity(), getString(R.string.serveur_changer_deconnecte), () -> {
                    // Les jetons appartiennent à l'ancien serveur.
                    Reglages.de(requireContext()).effacerJetons();
                    ConnexionActivity.ouvrir(requireContext(), null);
                    requireActivity().finish();
                }));
        vue.findViewById(R.id.profil_deconnexion).setOnClickListener(v ->
                new MaterialAlertDialogBuilder(requireContext())
                        .setTitle(R.string.bouton_se_deconnecter)
                        .setMessage(R.string.deconnexion_confirmer)
                        .setNegativeButton(R.string.bouton_annuler, null)
                        .setPositiveButton(R.string.bouton_se_deconnecter, (d, w) -> activite().deconnecter())
                        .show());
        afficherServeur();
        charger();
    }

    @Override
    public void onDestroyView() {
        for (Call<?> c : appels) c.cancel();
        appels.clear();
        super.onDestroyView();
    }

    private MainActivity activite() {
        return (MainActivity) requireActivity();
    }

    private void afficherServeur() {
        Reglages r = Reglages.de(requireContext());
        serveur.setText(r.enSimulation() ? getString(R.string.simulation) : r.serveur());
    }

    private void charger() {
        etat.chargement();
        Call<Moi> appel = ClientApi.api(requireContext()).moi();
        appels.add(appel);
        appel.enqueue(new Rappel<Moi>(requireContext()) {
            @Override
            public void succes(Moi moi) {
                if (!isAdded()) return;
                if (moi == null) {
                    etat.erreur(ErreurApi.illisible(requireContext()),
                            ProfilFragment.this::charger, activite()::deconnecter);
                    return;
                }
                afficher(moi);
                chargerContexte();
            }

            @Override
            public void echec(ErreurApi e) {
                if (!isAdded() || activite().traiterErreurSession(e)) return;
                etat.erreur(e, ProfilFragment.this::charger, activite()::deconnecter);
            }
        });
    }

    private void afficher(Moi moi) {
        activite().definirInitiales(moi.nomCourt);
        activite().definirEntete(getString(R.string.titre_profil),
                moi.matricule == null ? null : getString(R.string.matricule, moi.matricule));
        initiales.setText(Format.initiales(moi.nomCourt));
        // Forme complète « NOMS Prénoms », jamais tronquée.
        nom.setText(moi.nomComplet != null ? moi.nomComplet : moi.nomCourt);
        alerteMdp.setVisibility(moi.mdpProvisoire ? View.VISIBLE : View.GONE);

        coordonnees.removeAllViews();
        ajouterInfo(R.string.email, moi.email);
        ajouterInfo(R.string.telephone, moi.telephone);
        ajouterInfo(R.string.nee_le, Format.date(moi.dateNaissance));
        etat.contenu();
    }

    private void ajouterInfo(int libelle, @Nullable String valeur) {
        if (Format.vide(valeur)) return;
        View ligne = getLayoutInflater().inflate(R.layout.item_info, coordonnees, false);
        ((TextView) ligne.findViewById(R.id.info_libelle)).setText(libelle);
        ((TextView) ligne.findViewById(R.id.info_valeur)).setText(valeur);
        coordonnees.addView(ligne);
    }

    /** Classe et année sous le nom ; facultatif, les erreurs sont ignorées. */
    private void chargerContexte() {
        Call<InscriptionCourante> appel = ClientApi.api(requireContext()).inscriptionCourante();
        appels.add(appel);
        appel.enqueue(new Rappel<InscriptionCourante>(requireContext()) {
            @Override
            public void succes(InscriptionCourante i) {
                if (!isAdded()) return;
                String texte = i == null ? null : Format.contexte(i.niveau, i.classe, i.annee);
                contexte.setText(texte);
                contexte.setVisibility(texte == null ? View.GONE : View.VISIBLE);
            }

            @Override
            public void echec(ErreurApi e) {
                if (isAdded()) activite().traiterErreurSession(e);
            }
        });
    }

    private void brancherTheme(MaterialButtonToggleGroup groupe) {
        Reglages r = Reglages.de(requireContext());
        switch (r.theme()) {
            case Reglages.THEME_CLAIR:
                groupe.check(R.id.theme_clair);
                break;
            case Reglages.THEME_SOMBRE:
                groupe.check(R.id.theme_sombre);
                break;
            default:
                groupe.check(R.id.theme_systeme);
        }
        groupe.addOnButtonCheckedListener((g, id, coche) -> {
            if (!coche) return;
            String choix = id == R.id.theme_clair ? Reglages.THEME_CLAIR
                    : id == R.id.theme_sombre ? Reglages.THEME_SOMBRE : Reglages.THEME_SYSTEME;
            if (!choix.equals(r.theme())) r.enregistrerTheme(choix);
        });
    }

    private void dialogueMotDePasse() {
        View vue = getLayoutInflater().inflate(R.layout.dialogue_mot_de_passe, null, false);
        TextView erreur = vue.findViewById(R.id.mdp_erreur);
        TextInputLayout champActuel = vue.findViewById(R.id.mdp_champ_actuel);
        TextInputLayout champNouveau = vue.findViewById(R.id.mdp_champ_nouveau);
        TextInputLayout champConfirmation = vue.findViewById(R.id.mdp_champ_confirmation);
        TextInputEditText actuel = vue.findViewById(R.id.mdp_actuel);
        TextInputEditText nouveau = vue.findViewById(R.id.mdp_nouveau);
        TextInputEditText confirmation = vue.findViewById(R.id.mdp_confirmation);

        AlertDialog dialogue = new MaterialAlertDialogBuilder(requireContext())
                .setTitle(R.string.changer_mot_de_passe)
                .setView(vue)
                .setNegativeButton(R.string.bouton_annuler, null)
                .setPositiveButton(R.string.bouton_changer, null)
                .create();
        dialogue.setOnShowListener(d -> dialogue.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(b -> {
            erreur.setVisibility(View.GONE);
            champActuel.setError(null);
            champNouveau.setError(null);
            champConfirmation.setError(null);
            String a = texte(actuel);
            String n = texte(nouveau);
            if (a.isEmpty()) {
                champActuel.setError(getString(R.string.erreur_mot_de_passe_vide));
                return;
            }
            if (!n.equals(texte(confirmation))) {
                champConfirmation.setError(getString(R.string.mdp_differents));
                return;
            }
            // La longueur minimale est vérifiée par le serveur (RG-ADM-08) : son message s'affiche.
            b.setEnabled(false);
            Call<Void> appel = ClientApi.api(requireContext()).changerMotDePasse(new DemandeMotDePasse(a, n));
            appels.add(appel);
            appel.enqueue(new Rappel<Void>(requireContext()) {
                @Override
                public void succes(Void rien) {
                    if (!isAdded()) return;
                    dialogue.dismiss();
                    alerteMdp.setVisibility(View.GONE);
                    Toast.makeText(requireContext(), R.string.mdp_change, Toast.LENGTH_LONG).show();
                }

                @Override
                public void echec(ErreurApi e) {
                    if (!isAdded()) return;
                    b.setEnabled(true);
                    if (e.type == ErreurApi.Type.NON_AUTHENTIFIE) {
                        dialogue.dismiss();
                        activite().traiterErreurSession(e);
                        return;
                    }
                    String ea = e.erreurChamp("actuel");
                    String en = e.erreurChamp("nouveau");
                    champActuel.setError(ea);
                    champNouveau.setError(en);
                    if (ea == null && en == null) {
                        erreur.setText(e.message);
                        erreur.setVisibility(View.VISIBLE);
                    }
                }
            });
        }));
        dialogue.show();
    }

    private static String texte(TextInputEditText champ) {
        return champ.getText() == null ? "" : champ.getText().toString();
    }
}
