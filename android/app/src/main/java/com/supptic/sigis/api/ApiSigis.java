package com.supptic.sigis.api;

import com.supptic.sigis.modeles.DemandeConnexion;
import com.supptic.sigis.modeles.DemandeMotDePasse;
import com.supptic.sigis.modeles.DemandeRafraichissement;
import com.supptic.sigis.modeles.InscriptionCourante;
import com.supptic.sigis.modeles.Moi;
import com.supptic.sigis.modeles.ReponseConnexion;
import com.supptic.sigis.modeles.ReponseRafraichissement;
import com.supptic.sigis.modeles.Resultats;

import okhttp3.ResponseBody;
import retrofit2.Call;
import retrofit2.http.Body;
import retrofit2.http.GET;
import retrofit2.http.POST;
import retrofit2.http.Query;
import retrofit2.http.Streaming;

/** Endpoints de l'espace étudiant, relatifs à http://&lt;serveur&gt;/api/v1/ (docs/api.md). */
public interface ApiSigis {

    /** Se connecter — Public · F01. 401 identifiants invalides. */
    @POST("auth/token/")
    Call<ReponseConnexion> connecter(@Body DemandeConnexion demande);

    /** Renouveler le jeton d'accès — Public · F01. 401 jeton de rafraîchissement expiré. */
    @POST("auth/token/refresh/")
    Call<ReponseRafraichissement> rafraichir(@Body DemandeRafraichissement demande);

    /** Mon compte — Tous · F01. */
    @GET("auth/moi/")
    Call<Moi> moi();

    /** Changer son mot de passe — Tous · F01 · RG-ADM-08. 204 ; 400 actuel faux ou nouveau trop court. */
    @POST("auth/mot-de-passe/")
    Call<Void> changerMotDePasse(@Body DemandeMotDePasse demande);

    /**
     * Mes résultats — Étudiant · F14. Seulement les notes publiées (RG-NOT-05).
     * semestre null : paramètre omis, le serveur choisit le semestre.
     */
    @GET("etudiants/moi/resultats/")
    Call<Resultats> resultats(@Query("semestre") Integer semestre);

    /** Mon inscription de l'année — Étudiant · F09. */
    @GET("inscriptions/moi/courante/")
    Call<InscriptionCourante> inscriptionCourante();

    /** Relevé de notes en PDF — Étudiant · F14. 404 aucune note publiée pour ce semestre. */
    @Streaming
    @GET("etudiants/moi/releve/")
    Call<ResponseBody> releve(@Query("semestre") int semestre);

    /** Attestation de scolarité en PDF — Étudiant · F23. 409 inscription non validée. */
    @Streaming
    @GET("etudiants/moi/attestation/")
    Call<ResponseBody> attestation();
}
