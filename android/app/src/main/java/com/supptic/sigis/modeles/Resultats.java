package com.supptic.sigis.modeles;

import com.google.gson.annotations.SerializedName;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/**
 * Réponse de GET /etudiants/moi/resultats/?semestre=N (docs/api.md, F14).
 * Tout est calculé par le serveur (RG-VAL-10) à partir des seules notes publiées (RG-NOT-05) :
 * le téléphone n'affiche que ce qu'il reçoit. Sans ?semestre=, le serveur choisit le semestre.
 * Semestre sans note publiée : 200 avec ues vide.
 */
public class Resultats {
    @SerializedName("semestre")
    public int semestre;
    /** Libellé de l'année, ex. « 2026-2027 » */
    @SerializedName("annee")
    public String annee;
    /** null tant que le semestre n'est pas complet */
    @SerializedName("moyenne")
    public BigDecimal moyenne;
    @SerializedName("credits")
    public Credits credits;
    @SerializedName("ues")
    public List<Ue> ues;
    @SerializedName("rattrapage")
    public Rattrapage rattrapage;
    /** null, ADMIS, ADMIS_AVEC_DETTE ou REDOUBLE */
    @SerializedName("decision")
    public String decision;
    @SerializedName("niveau")
    public Integer niveau;
    @SerializedName("specialite")
    public String specialite;
    /** Nom de la classe, ex. « A », ou null */
    @SerializedName("classe")
    public String classe;
    /** Les deux semestres de l'année de l'étudiant, ex. [1, 2] */
    @SerializedName("semestres")
    public List<Integer> semestres;

    public static class Credits {
        @SerializedName("acquis")
        public int acquis;
        @SerializedName("total")
        public int total;
    }

    public static class Ue {
        @SerializedName("code")
        public String code;
        @SerializedName("credits")
        public int credits;
        @SerializedName("valide_a")
        public BigDecimal valideA;
        /** false : toutes les notes ne sont pas publiées, l'UE n'a pas encore de décision */
        @SerializedName("complete")
        public boolean complete;
        @SerializedName("moyenne")
        public BigDecimal moyenne;
        /** null tant que l'UE n'est pas complète */
        @SerializedName("validee")
        public Boolean validee;
        @SerializedName("credits_acquis")
        public int creditsAcquis;
        @SerializedName("ecs")
        public List<Ec> ecs;
    }

    public static class Ec {
        @SerializedName("code")
        public String code;
        @SerializedName("intitule")
        public String intitule;
        @SerializedName("note_minimale")
        public BigDecimal noteMinimale;
        @SerializedName("en_dette")
        public boolean enDette;
        /** Notes publiées par composante : CC, TP, SN, NOTE, RATTRAPAGE */
        @SerializedName("notes")
        public Map<String, Note> notes;
        @SerializedName("moyenne")
        public BigDecimal moyenne;
        @SerializedName("rattrapage")
        public boolean rattrapage;
    }

    public static class Note {
        @SerializedName("id")
        public long id;
        @SerializedName("valeur")
        public BigDecimal valeur;
        @SerializedName("absent")
        public boolean absent;
    }

    public static class Rattrapage {
        /** Date ISO 8601 (AAAA-MM-JJ) */
        @SerializedName("debut")
        public String debut;
        @SerializedName("fin")
        public String fin;
        /** Codes des EC concernés */
        @SerializedName("ecs")
        public List<String> ecs;
    }
}
