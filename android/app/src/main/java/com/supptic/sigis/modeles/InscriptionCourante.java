package com.supptic.sigis.modeles;

import com.google.gson.annotations.SerializedName;

/**
 * Réponse de GET /inscriptions/moi/courante/ (docs/api.md, F09).
 * Les UE (ues[]) ne sont pas lues : l'inscription se fait sur le web.
 */
public class InscriptionCourante {
    @SerializedName("id")
    public long id;
    /** PROPOSEE, CONFIRMEE ou VALIDEE (docs/uml/02-classes.md) */
    @SerializedName("statut")
    public String statut;
    /** Libellé du statut fourni par le serveur, affiché tel quel dans le badge */
    @SerializedName("statut_libelle")
    public String statutLibelle;
    /** Libellé de l'année, ex. « 2026-2027 » */
    @SerializedName("annee")
    public String annee;
    @SerializedName("niveau")
    public Integer niveau;
    @SerializedName("specialite")
    public String specialite;
    /** Nom de la classe, ex. « A », ou null avant le placement */
    @SerializedName("classe")
    public String classe;
    /** Nom du groupe de TP, ex. « G2 », ou null avant le placement */
    @SerializedName("groupe_tp")
    public String groupeTp;
    /** null, ADMIS, ADMIS_AVEC_DETTE ou REDOUBLE */
    @SerializedName("decision")
    public String decision;
}
