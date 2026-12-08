package com.supptic.sigis.modeles;

import com.google.gson.annotations.SerializedName;

import java.util.List;
import java.util.Map;

/** Format commun des erreurs de l'API : {"code", "detail", "erreurs": {"champ": ["message"]}}. */
public class CorpsErreur {
    @SerializedName("code")
    public String code;
    @SerializedName("detail")
    public String detail;
    @SerializedName("erreurs")
    public Map<String, List<String>> erreurs;
}
