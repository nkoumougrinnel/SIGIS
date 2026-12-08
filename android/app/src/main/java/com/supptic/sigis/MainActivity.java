package com.supptic.sigis;

import android.os.Bundle;
import android.view.View;
import android.widget.TextView;

import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.fragment.app.Fragment;

import com.google.android.material.bottomnavigation.BottomNavigationView;
import com.supptic.sigis.api.ClientApi;
import com.supptic.sigis.api.ErreurApi;
import com.supptic.sigis.api.Rappel;
import com.supptic.sigis.donnees.Reglages;
import com.supptic.sigis.modeles.Moi;
import com.supptic.sigis.ui.DocumentsFragment;
import com.supptic.sigis.ui.Format;
import com.supptic.sigis.ui.NotesFragment;
import com.supptic.sigis.ui.ProfilFragment;

/**
 * Espace étudiant (F16) : trois onglets en bas, Notes, Documents, Profil.
 * Sans jeton, renvoie à la connexion.
 */
public class MainActivity extends AppCompatActivity {

    private static final String CLE_ONGLET = "onglet";

    private TextView titre;
    private TextView sousTitre;
    private TextView initiales;
    private int ongletCourant;
    private boolean sessionTerminee;
    @Nullable
    private Moi moi;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (!Reglages.de(this).estConnecte()) {
            ConnexionActivity.ouvrir(this, null);
            finish();
            return;
        }
        WindowCompat.enableEdgeToEdge(getWindow());
        setContentView(R.layout.activity_main);

        View racine = findViewById(R.id.main);
        View entete = findViewById(R.id.entete);
        int hautEntete = entete.getPaddingTop();
        ViewCompat.setOnApplyWindowInsetsListener(racine, (v, insets) -> {
            Insets barres = insets.getInsets(WindowInsetsCompat.Type.systemBars());
            entete.setPadding(entete.getPaddingLeft(), hautEntete + barres.top,
                    entete.getPaddingRight(), entete.getPaddingBottom());
            v.setPadding(barres.left, 0, barres.right, 0);
            return insets; // la barre d'onglets gère elle-même la marge du bas
        });
        WindowCompat.getInsetsController(getWindow(), racine).setAppearanceLightStatusBars(false);

        titre = findViewById(R.id.entete_titre);
        sousTitre = findViewById(R.id.entete_sous_titre);
        initiales = findViewById(R.id.entete_initiales);

        BottomNavigationView onglets = findViewById(R.id.onglets);
        onglets.setOnItemSelectedListener(item -> {
            afficherOnglet(item.getItemId());
            return true;
        });
        onglets.setOnItemReselectedListener(item -> afficherOnglet(item.getItemId()));
        chargerMoi();
        int onglet = savedInstanceState == null ? R.id.onglet_notes
                : savedInstanceState.getInt(CLE_ONGLET, R.id.onglet_notes);
        if (savedInstanceState == null) {
            onglets.setSelectedItemId(onglet);
        } else {
            ongletCourant = onglet;
        }
    }

    /** Identité de l'étudiant (GET /auth/moi/) pour la pastille d'initiales et le matricule. */
    private void chargerMoi() {
        ClientApi.api(this).moi().enqueue(new Rappel<Moi>(this) {
            @Override
            public void succes(Moi corps) {
                if (isFinishing() || corps == null) return;
                moi = corps;
                definirInitiales(corps.nomCourt);
            }

            @Override
            public void echec(ErreurApi e) {
                if (!isFinishing()) traiterErreurSession(e);
                // Autres erreurs : chaque onglet affiche son propre état d'erreur.
            }
        });
    }

    /** Identité chargée, ou null tant qu'elle n'est pas arrivée. */
    @Nullable
    public Moi moi() {
        return moi;
    }

    @Override
    protected void onSaveInstanceState(Bundle etat) {
        super.onSaveInstanceState(etat);
        etat.putInt(CLE_ONGLET, ongletCourant);
    }

    /** Chaque passage sur un onglet recharge ses données : une note publiée sur le web apparaît. */
    private void afficherOnglet(int id) {
        ongletCourant = id;
        Fragment f;
        if (id == R.id.onglet_documents) {
            f = new DocumentsFragment();
        } else if (id == R.id.onglet_profil) {
            f = new ProfilFragment();
        } else {
            f = new NotesFragment();
        }
        getSupportFragmentManager().beginTransaction()
                .replace(R.id.conteneur, f)
                .commit();
    }

    /** En-tête commun : titre de l'écran et ligne de contexte (classe, année ou matricule). */
    public void definirEntete(CharSequence texteTitre, @Nullable CharSequence texteSousTitre) {
        titre.setText(texteTitre);
        sousTitre.setText(texteSousTitre);
        sousTitre.setVisibility(Format.vide(texteSousTitre == null ? null : texteSousTitre.toString())
                ? View.GONE : View.VISIBLE);
    }

    /** Pastille d'initiales de la forme courte « Prénom NOM ». */
    public void definirInitiales(@Nullable String nomCourt) {
        String i = Format.initiales(nomCourt);
        initiales.setText(i);
        initiales.setContentDescription(nomCourt == null ? null : getString(R.string.initiales_description, nomCourt));
        initiales.setVisibility(i.isEmpty() ? View.INVISIBLE : View.VISIBLE);
    }

    /**
     * Traite les erreurs communes à tous les onglets. Renvoie vrai si l'erreur est prise en charge
     * (401 : session expirée et rafraîchissement impossible → retour à la connexion).
     */
    public boolean traiterErreurSession(ErreurApi e) {
        if (e.type == ErreurApi.Type.NON_AUTHENTIFIE) {
            if (sessionTerminee) return true; // plusieurs appels peuvent échouer en même temps
            sessionTerminee = true;
            Reglages.de(this).effacerJetons();
            ConnexionActivity.ouvrir(this, getString(R.string.session_expiree));
            finish();
            return true;
        }
        return false;
    }

    /** Déconnexion volontaire : efface les jetons et revient à la connexion. */
    public void deconnecter() {
        if (sessionTerminee) return;
        sessionTerminee = true;
        Reglages.de(this).effacerJetons();
        ConnexionActivity.ouvrir(this, null);
        finish();
    }
}
