package com.supptic.sigis.modeles;

import com.google.gson.annotations.SerializedName;

/** Corps de POST /auth/token/ (docs/api.md, F01). */
public class DemandeConnexion {
    @SerializedName("identifiant")
    public final String identifiant;
    @SerializedName("mot_de_passe")
    public final String motDePasse;

    public DemandeConnexion(String identifiant, String motDePasse) {
        this.identifiant = identifiant;
        this.motDePasse = motDePasse;
    }
}
