package com.supptic.sigis.modeles;

import com.google.gson.annotations.SerializedName;

/** Corps de POST /auth/token/refresh/. */
public class DemandeRafraichissement {
    @SerializedName("refresh")
    public final String refresh;

    public DemandeRafraichissement(String refresh) {
        this.refresh = refresh;
    }
}
