package com.supptic.sigis.modeles;

import com.google.gson.annotations.SerializedName;

/** Réponse 200 de POST /auth/token/refresh/ : access (refresh seulement si le serveur le renouvelle). */
public class ReponseRafraichissement {
    @SerializedName("access")
    public String access;
    @SerializedName("refresh")
    public String refresh;
}
