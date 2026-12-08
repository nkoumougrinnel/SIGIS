package com.supptic.sigis.modeles;

import com.google.gson.annotations.SerializedName;

/** Réponse 200 de POST /auth/token/ : access, refresh, utilisateur. */
public class ReponseConnexion {
    @SerializedName("access")
    public String access;
    @SerializedName("refresh")
    public String refresh;
    @SerializedName("utilisateur")
    public Utilisateur utilisateur;

    public static class Utilisateur {
        @SerializedName("id")
        public long id;
        /** ETUDIANT, CANDIDAT, ENSEIGNANT, SCOLARITE, ADMIN */
        @SerializedName("role")
        public String role;
        @SerializedName("nom_court")
        public String nomCourt;
        @SerializedName("mdp_provisoire")
        public boolean mdpProvisoire;
    }
}
