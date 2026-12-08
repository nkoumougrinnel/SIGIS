package com.supptic.sigis.modeles;

import com.google.gson.annotations.SerializedName;

/**
 * Réponse de GET /auth/moi/ : identité, rôle, mdp_provisoire (docs/api.md, F01).
 * Champs alignés sur comptes/serializers.py (MoiSerializer).
 */
public class Moi {
    @SerializedName("id")
    public long id;
    @SerializedName("email")
    public String email;
    @SerializedName("nom")
    public String nom;
    @SerializedName("prenoms")
    public String prenoms;
    /** Forme complète « NOMS Prénoms ». */
    @SerializedName("nom_complet")
    public String nomComplet;
    /** Forme courte « Prénom NOM ». */
    @SerializedName("nom_court")
    public String nomCourt;
    @SerializedName("telephone")
    public String telephone;
    @SerializedName("role")
    public String role;
    @SerializedName("role_libelle")
    public String roleLibelle;
    @SerializedName("mdp_provisoire")
    public boolean mdpProvisoire;

    /*
     * Absents du contrat actuel de /auth/moi/ mais visibles sur les maquettes (Profil) :
     * affichés seulement si le serveur les renvoie un jour. Question posée à Germain.
     */
    @SerializedName("matricule")
    public String matricule;
    @SerializedName("date_naissance")
    public String dateNaissance;
}
