package com.supptic.sigis.modeles;

import com.google.gson.annotations.SerializedName;

/** Corps de POST /auth/mot-de-passe/ (F01, RG-ADM-08). */
public class DemandeMotDePasse {
    @SerializedName("actuel")
    public final String actuel;
    @SerializedName("nouveau")
    public final String nouveau;

    public DemandeMotDePasse(String actuel, String nouveau) {
        this.actuel = actuel;
        this.nouveau = nouveau;
    }
}
