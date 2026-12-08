package com.supptic.sigis;

import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.view.inputmethod.EditorInfo;

import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;

import com.google.android.material.button.MaterialButton;
import com.google.android.material.progressindicator.LinearProgressIndicator;
import com.google.android.material.textfield.TextInputEditText;
import com.google.android.material.textfield.TextInputLayout;
import com.supptic.sigis.api.ClientApi;
import com.supptic.sigis.api.ErreurApi;
import com.supptic.sigis.api.Rappel;
import com.supptic.sigis.donnees.Reglages;
import com.supptic.sigis.modeles.DemandeConnexion;
import com.supptic.sigis.modeles.ReponseConnexion;
import com.supptic.sigis.ui.DialogueServeur;

import retrofit2.Call;

/** Connexion de l'étudiant (F01, F16) : matricule ou e-mail, mot de passe, adresse du serveur. */
public class ConnexionActivity extends AppCompatActivity {

    private static final String EXTRA_MESSAGE = "message";
    private static final String ROLE_ETUDIANT = "ETUDIANT";

    private Reglages reglages;
    private TextInputLayout champIdentifiant;
    private TextInputLayout champMdp;
    private TextInputEditText identifiant;
    private TextInputEditText mdp;
    private MaterialButton bouton;
    private LinearProgressIndicator progression;
    private android.widget.TextView erreur;
    private android.widget.TextView serveurTexte;
    private Call<ReponseConnexion> appel;

    /** Ouvre la connexion en effaçant la pile, avec un message facultatif (ex. session expirée). */
    public static void ouvrir(Context contexte, String message) {
        Intent i = new Intent(contexte, ConnexionActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        if (message != null) i.putExtra(EXTRA_MESSAGE, message);
        contexte.startActivity(i);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WindowCompat.enableEdgeToEdge(getWindow());
        setContentView(R.layout.activity_connexion);
        reglages = Reglages.de(this);

        View racine = findViewById(R.id.connexion_racine);
        View entete = findViewById(R.id.connexion_entete);
        int hautEntete = entete.getPaddingTop();
        ViewCompat.setOnApplyWindowInsetsListener(racine, (v, insets) -> {
            Insets barres = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.ime());
            entete.setPadding(entete.getPaddingLeft(), hautEntete + barres.top,
                    entete.getPaddingRight(), entete.getPaddingBottom());
            v.setPadding(barres.left, 0, barres.right, barres.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        // Icônes de la barre d'état claires sur l'en-tête nav_bg
        WindowCompat.getInsetsController(getWindow(), racine).setAppearanceLightStatusBars(false);

        champIdentifiant = findViewById(R.id.connexion_champ_identifiant);
        champMdp = findViewById(R.id.connexion_champ_mdp);
        identifiant = findViewById(R.id.connexion_identifiant);
        mdp = findViewById(R.id.connexion_mdp);
        bouton = findViewById(R.id.connexion_bouton);
        progression = findViewById(R.id.connexion_progression);
        erreur = findViewById(R.id.connexion_erreur);
        serveurTexte = findViewById(R.id.connexion_serveur_texte);

        bouton.setOnClickListener(v -> connecter());
        mdp.setOnEditorActionListener((v, action, e) -> {
            if (action == EditorInfo.IME_ACTION_DONE) {
                connecter();
                return true;
            }
            return false;
        });
        findViewById(R.id.connexion_serveur_modifier).setOnClickListener(v ->
                DialogueServeur.afficher(this, null, this::afficherServeur));

        String message = getIntent().getStringExtra(EXTRA_MESSAGE);
        if (message != null) afficherErreur(message);
        afficherServeur();
    }

    @Override
    protected void onDestroy() {
        if (appel != null) appel.cancel();
        super.onDestroy();
    }

    private void afficherServeur() {
        String serveur = reglages.serveur();
        if (reglages.enSimulation()) {
            serveurTexte.setText(R.string.serveur_simulation);
        } else if (serveur == null) {
            serveurTexte.setText(R.string.serveur_non_renseigne);
        } else {
            serveurTexte.setText(getString(R.string.serveur_libelle, serveur));
        }
    }

    private void afficherErreur(CharSequence message) {
        erreur.setText(message);
        erreur.setVisibility(message == null ? View.GONE : View.VISIBLE);
    }

    private void occupe(boolean oui) {
        bouton.setEnabled(!oui);
        bouton.setText(oui ? R.string.connexion_en_cours : R.string.bouton_se_connecter);
        progression.setVisibility(oui ? View.VISIBLE : View.GONE);
        identifiant.setEnabled(!oui);
        mdp.setEnabled(!oui);
    }

    private void connecter() {
        afficherErreur(null);
        champIdentifiant.setError(null);
        champMdp.setError(null);
        String id = identifiant.getText() == null ? "" : identifiant.getText().toString().trim();
        String motDePasse = mdp.getText() == null ? "" : mdp.getText().toString();
        boolean ok = true;
        if (id.isEmpty()) {
            champIdentifiant.setError(getString(R.string.erreur_identifiant_vide));
            ok = false;
        }
        if (motDePasse.isEmpty()) {
            champMdp.setError(getString(R.string.erreur_mot_de_passe_vide));
            ok = false;
        }
        if (reglages.serveur() == null) {
            afficherErreur(getString(R.string.erreur_serveur_manquant));
            ok = false;
        }
        if (!ok) return;

        occupe(true);
        reglages.effacerJetons();
        try {
            appel = ClientApi.api(this).connecter(new DemandeConnexion(id, motDePasse));
        } catch (RuntimeException ex) {
            // Adresse impossible à transformer en URL : jamais de plantage ni de chargement infini.
            occupe(false);
            afficherErreur(getString(R.string.erreur_serveur_invalide));
            return;
        }
        appel.enqueue(new Rappel<ReponseConnexion>(this) {
            @Override
            public void succes(ReponseConnexion r) {
                occupe(false);
                if (r == null || r.access == null || r.utilisateur == null) {
                    afficherErreur(ErreurApi.illisible(ConnexionActivity.this).message);
                    return;
                }
                // F16 : l'application Android est l'espace étudiant.
                if (!ROLE_ETUDIANT.equals(r.utilisateur.role)) {
                    afficherErreur(getString(R.string.erreur_role_non_etudiant));
                    return;
                }
                reglages.enregistrerJetons(r.access, r.refresh);
                startActivity(new Intent(ConnexionActivity.this, MainActivity.class));
                finish();
            }

            @Override
            public void echec(ErreurApi e) {
                occupe(false);
                afficherErreur(e.message);
            }
        });
    }
}
