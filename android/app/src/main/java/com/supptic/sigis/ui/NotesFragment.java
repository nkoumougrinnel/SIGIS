package com.supptic.sigis.ui;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.fragment.app.Fragment;

import com.google.android.material.button.MaterialButton;
import com.google.android.material.button.MaterialButtonToggleGroup;
import com.supptic.sigis.MainActivity;
import com.supptic.sigis.R;
import com.supptic.sigis.api.ClientApi;
import com.supptic.sigis.api.ErreurApi;
import com.supptic.sigis.api.Rappel;
import com.supptic.sigis.modeles.Resultats;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import retrofit2.Call;

/**
 * Mes notes (F14, F16). N'affiche que ce que renvoie GET /etudiants/moi/resultats/ :
 * notes publiées seulement (RG-NOT-05), moyennes, crédits et décision calculés par le serveur
 * (RG-VAL-10). Aucun calcul sur le téléphone.
 */
public class NotesFragment extends Fragment {

    private static final String CLE_SEMESTRE = "semestre";

    private VueEtat etat;
    private MaterialButtonToggleGroup choixSemestre;
    private TextView moyenne;
    private TextView credits;
    private View decisionLigne;
    private TextView decision;
    private View rattrapage;
    private TextView rattrapageTitre;
    private TextView rattrapageListe;
    private LinearLayout ues;

    private final List<Call<?>> appels = new ArrayList<>();
    private int semestre;
    private boolean semestreMemorise;

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup parent, @Nullable Bundle etatSauve) {
        return inflater.inflate(R.layout.fragment_notes, parent, false);
    }

    @Override
    public void onViewCreated(@NonNull View vue, @Nullable Bundle etatSauve) {
        View resultats = vue.findViewById(R.id.notes_resultats);
        etat = new VueEtat(vue.findViewById(R.id.etat), resultats);
        choixSemestre = vue.findViewById(R.id.notes_semestres);
        moyenne = vue.findViewById(R.id.notes_moyenne);
        credits = vue.findViewById(R.id.notes_credits);
        decisionLigne = vue.findViewById(R.id.notes_decision_ligne);
        decision = vue.findViewById(R.id.notes_decision);
        rattrapage = vue.findViewById(R.id.notes_rattrapage);
        rattrapageTitre = vue.findViewById(R.id.notes_rattrapage_titre);
        rattrapageListe = vue.findViewById(R.id.notes_rattrapage_liste);
        ues = vue.findViewById(R.id.notes_ues);

        if (etatSauve != null) {
            semestre = etatSauve.getInt(CLE_SEMESTRE, 1);
            semestreMemorise = true;
        }
        activite().definirEntete(getString(R.string.titre_mes_notes), null);
        charger(semestreMemorise ? semestre : null);
    }

    @Override
    public void onSaveInstanceState(@NonNull Bundle etatSauve) {
        super.onSaveInstanceState(etatSauve);
        etatSauve.putInt(CLE_SEMESTRE, semestre);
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

    /**
     * Charge les résultats d'un semestre ; null au premier affichage : le serveur choisit le
     * semestre et renvoie la liste des semestres de l'année (« semestres »).
     */
    private void charger(@Nullable Integer demande) {
        etat.chargement();
        Call<Resultats> appel = ClientApi.api(requireContext()).resultats(demande);
        appels.add(appel);
        appel.enqueue(new Rappel<Resultats>(requireContext()) {
            @Override
            public void succes(Resultats r) {
                if (!isAdded()) return;
                if (r == null) {
                    etat.erreur(ErreurApi.illisible(requireContext()),
                            () -> charger(demande), activite()::deconnecter);
                    return;
                }
                semestre = r.semestre;
                activite().definirEntete(getString(R.string.titre_mes_notes),
                        Format.contexte(r.niveau, r.classe, r.annee));
                preparerSemestres(r.semestres, r.semestre);
                afficher(r);
            }

            @Override
            public void echec(ErreurApi e) {
                if (!isAdded() || activite().traiterErreurSession(e)) return;
                etat.erreur(e, () -> charger(demande), activite()::deconnecter);
            }
        });
    }

    /** Boutons « Semestre N » d'après la liste envoyée par le serveur. */
    private void preparerSemestres(@Nullable List<Integer> semestres, int courant) {
        List<Integer> liste = semestres == null || semestres.isEmpty()
                ? java.util.Collections.singletonList(courant) : semestres;
        choixSemestre.clearOnButtonCheckedListeners();
        choixSemestre.removeAllViews();
        for (Integer s : liste) {
            MaterialButton b = (MaterialButton) getLayoutInflater()
                    .inflate(R.layout.bouton_semestre, choixSemestre, false);
            b.setId(View.generateViewId());
            b.setText(getString(R.string.semestre_n, s));
            b.setTag(s);
            choixSemestre.addView(b);
            if (s == courant) choixSemestre.check(b.getId());
        }
        choixSemestre.addOnButtonCheckedListener((groupe, id, coche) -> {
            if (!coche) return;
            int choisi = (Integer) groupe.findViewById(id).getTag();
            if (choisi != semestre) charger(choisi);
        });
    }

    private void afficher(@Nullable Resultats r) {
        if (r == null || r.ues == null || r.ues.isEmpty()) {
            etat.vide(getString(R.string.notes_vide_titre), getString(R.string.notes_vide, semestre));
            return;
        }
        String sansValeur = getString(R.string.sans_valeur);
        String m = Format.note(r.moyenne);
        moyenne.setText(m == null ? sansValeur : m);
        credits.setText(r.credits == null ? sansValeur
                : getString(R.string.credits_sur, r.credits.acquis, r.credits.total));
        afficherDecision(r.decision);

        // Intitulé et moyenne des EC, pour la liste du rattrapage.
        Map<String, Resultats.Ec> ecParCode = new HashMap<>();
        for (Resultats.Ue ue : r.ues) {
            if (ue.ecs == null) continue;
            for (Resultats.Ec ec : ue.ecs) ecParCode.put(ec.code, ec);
        }
        afficherRattrapage(r.rattrapage, ecParCode);

        ues.removeAllViews();
        LayoutInflater inflater = getLayoutInflater();
        for (Resultats.Ue ue : r.ues) {
            ues.addView(carteUe(inflater, ue));
        }
        etat.contenu();
    }

    private void afficherDecision(@Nullable String code) {
        if (code == null) {
            decisionLigne.setVisibility(View.GONE);
            return;
        }
        switch (code) {
            case "ADMIS":
                Badge.appliquer(decision, getString(R.string.decision_admis), Badge.Ton.SUCCES);
                break;
            case "ADMIS_AVEC_DETTE":
                Badge.appliquer(decision, getString(R.string.decision_admis_dette), Badge.Ton.ATTENTE);
                break;
            case "REDOUBLE":
                Badge.appliquer(decision, getString(R.string.decision_redouble), Badge.Ton.DANGER);
                break;
            default:
                Badge.appliquer(decision, code, Badge.Ton.NEUTRE);
        }
        decisionLigne.setVisibility(View.VISIBLE);
    }

    private void afficherRattrapage(@Nullable Resultats.Rattrapage ratt, Map<String, Resultats.Ec> ecParCode) {
        if (ratt == null || ratt.ecs == null || ratt.ecs.isEmpty()) {
            rattrapage.setVisibility(View.GONE);
            return;
        }
        String nombre = getResources().getQuantityString(R.plurals.nombre_ec, ratt.ecs.size(), ratt.ecs.size());
        String periode = Format.periode(ratt.debut, ratt.fin);
        rattrapageTitre.setText(periode == null
                ? getString(R.string.rattrapage_titre_sans_dates, nombre)
                : getString(R.string.rattrapage_titre, nombre, periode));
        StringBuilder liste = new StringBuilder();
        for (String code : ratt.ecs) {
            Resultats.Ec ec = ecParCode.get(code);
            String nom = ec != null && ec.intitule != null ? ec.intitule : code;
            String note = ec == null ? null : Format.note(ec.moyenne);
            String min = ec == null ? null : Format.nombre(ec.noteMinimale);
            if (liste.length() > 0) liste.append('\n');
            if (note == null) {
                liste.append("· ").append(nom);
            } else if (min == null) {
                liste.append(getString(R.string.rattrapage_ligne, nom, note));
            } else {
                liste.append(getString(R.string.rattrapage_ligne_min, nom, note, min));
            }
        }
        rattrapageListe.setText(liste);
        rattrapage.setVisibility(View.VISIBLE);
    }

    private View carteUe(LayoutInflater inflater, Resultats.Ue ue) {
        View carte = inflater.inflate(R.layout.item_ue, ues, false);
        ((TextView) carte.findViewById(R.id.ue_code)).setText(getString(R.string.ue_titre, ue.code));
        String credits = getResources().getQuantityString(R.plurals.credits, ue.credits, ue.credits);
        String seuil = Format.nombre(ue.valideA);
        ((TextView) carte.findViewById(R.id.ue_details)).setText(seuil == null ? credits
                : getString(R.string.ue_details, credits, seuil));

        TextView badge = carte.findViewById(R.id.ue_badge);
        String m = Format.note(ue.moyenne);
        boolean decidee = ue.complete && ue.validee != null && m != null;
        if (!decidee) {
            // UE incomplète : pas encore de décision, donc pas de badge Validée / Non validée.
            badge.setVisibility(View.GONE);
        } else if (ue.validee) {
            Badge.appliquer(badge, getString(R.string.ue_validee, m), Badge.Ton.SUCCES);
        } else {
            Badge.appliquer(badge, getString(R.string.ue_non_validee, m), Badge.Ton.DANGER);
        }

        LinearLayout ecs = carte.findViewById(R.id.ue_ecs);
        TextView voir = carte.findViewById(R.id.ue_voir);
        int nb = ue.ecs == null ? 0 : ue.ecs.size();
        if (ue.ecs != null) {
            for (Resultats.Ec ec : ue.ecs) ecs.addView(ligneEc(inflater, ecs, ec));
        }
        if (nb == 0) {
            voir.setVisibility(View.GONE);
            return carte;
        }
        // Comme la maquette : EC dépliés pour une UE non validée, repliés sinon.
        boolean deplie = decidee && !ue.validee;
        String libelleVoir = nb == 1 ? getString(R.string.voir_l_ec) : getString(R.string.voir_les_ec, nb);
        ecs.setVisibility(deplie ? View.VISIBLE : View.GONE);
        voir.setText(deplie ? getString(R.string.masquer_les_ec) : libelleVoir);
        voir.setOnClickListener(v -> {
            boolean ouvrir = ecs.getVisibility() != View.VISIBLE;
            ecs.setVisibility(ouvrir ? View.VISIBLE : View.GONE);
            voir.setText(ouvrir ? getString(R.string.masquer_les_ec) : libelleVoir);
        });
        return carte;
    }

    private View ligneEc(LayoutInflater inflater, ViewGroup parent, Resultats.Ec ec) {
        View ligne = inflater.inflate(R.layout.item_ec, parent, false);
        ((TextView) ligne.findViewById(R.id.ec_intitule)).setText(ec.intitule != null ? ec.intitule : ec.code);
        ligne.findViewById(R.id.ec_rattrapage).setVisibility(ec.rattrapage ? View.VISIBLE : View.GONE);
        String m = Format.note(ec.moyenne);
        ((TextView) ligne.findViewById(R.id.ec_moyenne)).setText(m == null ? getString(R.string.sans_valeur) : m);
        return ligne;
    }
}
