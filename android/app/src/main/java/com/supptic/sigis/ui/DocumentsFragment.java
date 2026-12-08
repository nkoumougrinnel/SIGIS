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
import com.supptic.sigis.MainActivity;
import com.supptic.sigis.R;
import com.supptic.sigis.api.ClientApi;
import com.supptic.sigis.api.ErreurApi;
import com.supptic.sigis.api.Rappel;
import com.supptic.sigis.modeles.InscriptionCourante;
import com.supptic.sigis.modeles.Moi;
import com.supptic.sigis.modeles.Resultats;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Supplier;

import okhttp3.ResponseBody;
import retrofit2.Call;

/**
 * Mes documents (F14, F23, F16) : inscription de l'année, relevé de chaque semestre, attestation.
 * Les PDF sont produits par l'API ; le téléphone les télécharge avec le jeton et les ouvre.
 */
public class DocumentsFragment extends Fragment {

    private static final String STATUT_VALIDEE = "VALIDEE";

    private VueEtat etat;
    private LinearLayout liste;
    private TextView inscriptionAnnee;
    private TextView inscriptionClasse;
    private TextView inscriptionBadge;
    private TextView inscriptionDetail;
    private final List<Call<?>> appels = new ArrayList<>();

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup parent, @Nullable Bundle etatSauve) {
        return inflater.inflate(R.layout.fragment_documents, parent, false);
    }

    @Override
    public void onViewCreated(@NonNull View vue, @Nullable Bundle etatSauve) {
        etat = new VueEtat(vue.findViewById(R.id.etat), vue.findViewById(R.id.documents_contenu));
        liste = vue.findViewById(R.id.documents_liste);
        inscriptionAnnee = vue.findViewById(R.id.inscription_annee);
        inscriptionClasse = vue.findViewById(R.id.inscription_classe);
        inscriptionBadge = vue.findViewById(R.id.inscription_badge);
        inscriptionDetail = vue.findViewById(R.id.inscription_detail);

        Moi moi = activite().moi();
        activite().definirEntete(getString(R.string.titre_mes_documents),
                moi == null || moi.matricule == null ? null : getString(R.string.matricule, moi.matricule));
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

    private void charger() {
        etat.chargement();
        Call<InscriptionCourante> appel = ClientApi.api(requireContext()).inscriptionCourante();
        appels.add(appel);
        appel.enqueue(new Rappel<InscriptionCourante>(requireContext()) {
            @Override
            public void succes(InscriptionCourante i) {
                if (isAdded()) afficher(i);
            }

            @Override
            public void echec(ErreurApi e) {
                if (!isAdded() || activite().traiterErreurSession(e)) return;
                if (e.type == ErreurApi.Type.INTROUVABLE) {
                    afficher(null); // pas d'inscription cette année
                } else {
                    etat.erreur(e, DocumentsFragment.this::charger, activite()::deconnecter);
                }
            }
        });
    }

    private void afficher(@Nullable InscriptionCourante i) {
        afficherInscription(i);
        liste.removeAllViews();
        ajouterAttestation(i);
        etat.contenu();
        chargerSemestres();
    }

    /**
     * Sans ?semestre=, le serveur choisit le semestre et renvoie les semestres de l'année
     * (« semestres ») : une carte de relevé par semestre, placée avant l'attestation.
     */
    private void chargerSemestres() {
        Call<Resultats> appel = ClientApi.api(requireContext()).resultats(null);
        appels.add(appel);
        appel.enqueue(new Rappel<Resultats>(requireContext()) {
            @Override
            public void succes(Resultats r) {
                if (!isAdded() || r == null) return;
                List<Integer> semestres = r.semestres == null || r.semestres.isEmpty()
                        ? java.util.Collections.singletonList(r.semestre) : r.semestres;
                int position = 0;
                for (Integer s : semestres) {
                    View carte = ajouterReleve(s, position++);
                    if (s == r.semestre) {
                        marquerReleve(carte, r);
                    } else {
                        verifierReleve(carte, s);
                    }
                }
            }

            @Override
            public void echec(ErreurApi e) {
                if (!isAdded() || activite().traiterErreurSession(e)) return;
                // Semestres inconnus : la carte d'attestation reste seule ; on affiche l'erreur.
                View carte = ajouterReleve(null, 0);
                TextView erreur = carte.findViewById(R.id.document_erreur);
                erreur.setText(e.message);
                erreur.setVisibility(View.VISIBLE);
                carte.findViewById(R.id.document_telecharger).setVisibility(View.GONE);
            }
        });
    }

    private void afficherInscription(@Nullable InscriptionCourante i) {
        if (i == null) {
            inscriptionAnnee.setText(R.string.mon_inscription);
            inscriptionClasse.setText(R.string.inscription_aucune);
            inscriptionClasse.setTextAppearance(R.style.TextAppearance_SIGIS_BodySm);
            inscriptionBadge.setVisibility(View.GONE);
            inscriptionDetail.setVisibility(View.GONE);
            return;
        }
        inscriptionAnnee.setText(Format.vide(i.annee) ? getString(R.string.mon_inscription)
                : getString(R.string.mon_inscription_annee, i.annee));
        String classe = Format.classe(i.niveau, i.classe);
        inscriptionClasse.setText(classe == null ? getString(R.string.sans_valeur) : classe);
        inscriptionDetail.setText(Format.vide(i.groupeTp) ? null : getString(R.string.groupe_tp, i.groupeTp));
        inscriptionDetail.setVisibility(Format.vide(i.groupeTp) ? View.GONE : View.VISIBLE);
        String libelle = Format.vide(i.statutLibelle) ? i.statut : i.statutLibelle;
        if (libelle == null) {
            inscriptionBadge.setVisibility(View.GONE);
            return;
        }
        inscriptionBadge.setVisibility(View.VISIBLE);
        Badge.Ton ton = STATUT_VALIDEE.equals(i.statut) ? Badge.Ton.SUCCES
                : "CONFIRMEE".equals(i.statut) ? Badge.Ton.ATTENTE : Badge.Ton.NEUTRE;
        // Libellé fourni par le serveur (statut_libelle).
        Badge.appliquer(inscriptionBadge, libelle, ton);
    }

    /** Carte du relevé d'un semestre (semestre null : relevé dont le semestre est inconnu). */
    private View ajouterReleve(@Nullable Integer semestre, int position) {
        View carte = getLayoutInflater().inflate(R.layout.item_document, liste, false);
        liste.addView(carte, position);
        TextView titre = carte.findViewById(R.id.document_titre);
        TextView detail = carte.findViewById(R.id.document_detail);
        TextView badge = carte.findViewById(R.id.document_badge);
        MaterialButton bouton = carte.findViewById(R.id.document_telecharger);
        titre.setText(semestre == null ? getString(R.string.releve_titre_seul) : getString(R.string.releve_titre, semestre));
        detail.setText(R.string.releve_detail);
        badge.setVisibility(View.GONE);
        bouton.setEnabled(false);
        if (semestre != null) {
            brancherTelechargement(carte, () -> ClientApi.api(requireContext()).releve(semestre),
                    "releve-s" + semestre + ".pdf");
        }
        return carte;
    }

    /** Relevé disponible si le serveur a des notes publiées pour ce semestre (RG-REL-01). */
    private void marquerReleve(View carte, @Nullable Resultats r) {
        boolean publie = r != null && r.ues != null && !r.ues.isEmpty();
        disponibilite(carte, publie, R.string.releve_detail, R.string.releve_pas_publie_detail,
                R.string.badge_pas_publie);
    }

    private void verifierReleve(View carte, int semestre) {
        Call<Resultats> appel = ClientApi.api(requireContext()).resultats(semestre);
        appels.add(appel);
        appel.enqueue(new Rappel<Resultats>(requireContext()) {
            @Override
            public void succes(Resultats r) {
                if (isAdded()) marquerReleve(carte, r);
            }

            @Override
            public void echec(ErreurApi e) {
                if (!isAdded() || activite().traiterErreurSession(e)) return;
                // Disponibilité inconnue : on laisse le serveur répondre au téléchargement.
                carte.findViewById(R.id.document_telecharger).setEnabled(true);
            }
        });
    }

    /** Carte de l'attestation : le serveur la refuse (409) tant que l'inscription n'est pas validée. */
    private void ajouterAttestation(@Nullable InscriptionCourante i) {
        View carte = getLayoutInflater().inflate(R.layout.item_document, liste, false);
        liste.addView(carte);
        ((TextView) carte.findViewById(R.id.document_titre)).setText(R.string.attestation_titre);
        brancherTelechargement(carte, () -> ClientApi.api(requireContext()).attestation(), "attestation.pdf");
        boolean validee = i != null && STATUT_VALIDEE.equals(i.statut);
        disponibilite(carte, validee, R.string.attestation_detail, R.string.attestation_attente_detail,
                R.string.badge_pas_disponible);
        String annee = i == null ? null : i.annee;
        if (validee && !Format.vide(annee)) {
            ((TextView) carte.findViewById(R.id.document_detail)).setText(getString(R.string.attestation_annee, annee));
        }
    }

    private void disponibilite(View carte, boolean disponible, int detailDispo, int detailAttente, int badgeAttente) {
        TextView detail = carte.findViewById(R.id.document_detail);
        TextView badge = carte.findViewById(R.id.document_badge);
        MaterialButton bouton = carte.findViewById(R.id.document_telecharger);
        badge.setVisibility(View.VISIBLE);
        if (disponible) {
            Badge.appliquer(badge, getString(R.string.badge_disponible), Badge.Ton.SUCCES);
            detail.setText(detailDispo);
            bouton.setVisibility(View.VISIBLE);
            bouton.setEnabled(true);
        } else {
            Badge.appliquer(badge, getString(badgeAttente), Badge.Ton.NEUTRE);
            detail.setText(detailAttente);
            bouton.setVisibility(View.GONE);
        }
    }

    private void brancherTelechargement(View carte, Supplier<Call<ResponseBody>> fabrique, String nomFichier) {
        MaterialButton bouton = carte.findViewById(R.id.document_telecharger);
        TextView erreur = carte.findViewById(R.id.document_erreur);
        bouton.setOnClickListener(v -> {
            erreur.setVisibility(View.GONE);
            bouton.setEnabled(false);
            bouton.setText(R.string.telechargement_en_cours);
            Telechargement.lancer(requireActivity(), fabrique.get(), nomFichier, new Telechargement.Suivi() {
                @Override
                public void termine() {
                    if (!isAdded()) return;
                    bouton.setEnabled(true);
                    bouton.setText(R.string.bouton_telecharger_pdf);
                }

                @Override
                public void echec(ErreurApi e) {
                    if (!isAdded() || activite().traiterErreurSession(e)) return;
                    bouton.setEnabled(true);
                    bouton.setText(R.string.bouton_telecharger_pdf);
                    erreur.setText(e.message);
                    erreur.setVisibility(View.VISIBLE);
                }
            });
        });
    }
}
