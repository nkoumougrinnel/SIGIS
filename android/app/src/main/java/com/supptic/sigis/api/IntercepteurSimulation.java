package com.supptic.sigis.api;

import android.content.Context;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;

import okhttp3.Interceptor;
import okhttp3.MediaType;
import okhttp3.Protocol;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.ResponseBody;
import okio.Buffer;

/**
 * Réponses simulées, conformes à docs/api.md, pour travailler sans serveur.
 * Activé seulement dans une version de développement, avec l'adresse de serveur « simulation »
 * (voir {@link com.supptic.sigis.donnees.Reglages#enSimulation()}). Désactivé par défaut.
 *
 * <p>Comptes acceptés : matricule 25T014 ou aicha.mbarga@exemple.cm, avec n'importe quel mot de
 * passe. Changement de mot de passe : « faux » comme mot de passe actuel renvoie l'erreur 400.
 * Données : assets/simulation/*.json, copies des réponses réelles de l'API sur les données de
 * seed_demo (semestre 1 = UE IT11 à IT15, IT14 incomplète ; semestre 2 sans note publiée).
 */
final class IntercepteurSimulation implements Interceptor {

    private static final MediaType JSON = MediaType.get("application/json; charset=utf-8");
    private static final MediaType PDF = MediaType.get("application/pdf");
    private static final long DELAI_MS = 500; // laisse voir l'état de chargement

    private final Context app;

    IntercepteurSimulation(Context app) {
        this.app = app;
    }

    @Override
    public Response intercept(Chain chaine) throws IOException {
        Request r = chaine.request();
        try {
            Thread.sleep(DELAI_MS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IOException("Simulation interrompue", e);
        }
        String chemin = r.url().encodedPath().replaceFirst("^/api/v1/", "");
        String methode = r.method();
        boolean authentifie = r.header("Authorization") != null;

        if (methode.equals("POST") && chemin.equals("auth/token/")) {
            String corps = lireCorps(r);
            boolean connu = corps.contains("\"25T014\"") || corps.contains("\"aicha.mbarga@exemple.cm\"");
            return connu ? json(r, 200, "connexion.json") : json(r, 401, "erreur_identifiants.json");
        }
        if (methode.equals("POST") && chemin.equals("auth/token/refresh/")) {
            return texte(r, 200, "{\"access\": \"simulation.acces\"}");
        }
        if (!authentifie) {
            return json(r, 401, "erreur_non_authentifie.json");
        }
        switch (chemin) {
            case "auth/moi/":
                return json(r, 200, "moi.json");
            case "auth/mot-de-passe/":
                if (lireCorps(r).contains("\"actuel\":\"faux\"")) {
                    return json(r, 400, "erreur_mot_de_passe.json");
                }
                return reponse(r, 204, ResponseBody.create(new byte[0], null));
            case "etudiants/moi/resultats/": {
                // Sans ?semestre=, le serveur choisit : ici le semestre 1.
                int semestre = semestre(r);
                if (semestre == 1) return json(r, 200, "resultats_s1.json");
                return texte(r, 200, lireAsset("resultats_vide.json")
                        .replace("\"semestre\": 2,", "\"semestre\": " + semestre + ","));
            }
            case "inscriptions/moi/courante/":
                return json(r, 200, "inscription.json");
            case "etudiants/moi/releve/":
                if (semestre(r) != 1) return json(r, 404, "erreur_releve.json");
                return reponse(r, 200, ResponseBody.create(pdf("Releve de notes - Semestre 1",
                        "MBARGA ONANA Aïcha Laure - 25T014",
                        "Document de simulation : aucune donnée réelle."), PDF));
            case "etudiants/moi/attestation/":
                return reponse(r, 200, ResponseBody.create(pdf("Attestation de scolarité",
                        "MBARGA ONANA Aïcha Laure - 25T014 - Année 2026-2027",
                        "Document de simulation : aucune donnée réelle."), PDF));
            default:
                return texte(r, 404, "{\"code\": \"introuvable\", \"detail\": \"Ressource introuvable.\", \"erreurs\": {}}");
        }
    }

    private static int semestre(Request r) {
        String s = r.url().queryParameter("semestre");
        try {
            return s == null ? 1 : Integer.parseInt(s);
        } catch (NumberFormatException e) {
            return 1;
        }
    }

    private static String lireCorps(Request r) throws IOException {
        if (r.body() == null) return "";
        Buffer b = new Buffer();
        r.body().writeTo(b);
        return b.readUtf8().replace(" ", "");
    }

    private String lireAsset(String nom) throws IOException {
        try (InputStream in = app.getAssets().open("simulation/" + nom)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] tampon = new byte[4096];
            int n;
            while ((n = in.read(tampon)) > 0) out.write(tampon, 0, n);
            return out.toString("UTF-8");
        }
    }

    private Response json(Request r, int code, String asset) throws IOException {
        return texte(r, code, lireAsset(asset));
    }

    private static Response texte(Request r, int code, String json) {
        return reponse(r, code, ResponseBody.create(json, JSON));
    }

    private static Response reponse(Request r, int code, ResponseBody corps) {
        return new Response.Builder()
                .request(r)
                .protocol(Protocol.HTTP_1_1)
                .code(code)
                .message("Simulation")
                .body(corps)
                .build();
    }

    /** Petit PDF valide d'une page (Helvetica, encodage WinAnsi). */
    private static byte[] pdf(String titre, String ligne1, String ligne2) {
        Charset latin1 = StandardCharsets.ISO_8859_1;
        String contenu = "BT /F1 18 Tf 72 760 Td (" + echapper(titre) + ") Tj ET\n"
                + "BT /F1 11 Tf 72 730 Td (" + echapper(ligne1) + ") Tj ET\n"
                + "BT /F1 11 Tf 72 712 Td (" + echapper(ligne2) + ") Tj ET\n"
                + "BT /F1 9 Tf 72 60 Td (" + echapper("Document généré par SIGIS, sans valeur officielle") + ") Tj ET\n";
        String[] objets = {
                "<< /Type /Catalog /Pages 2 0 R >>",
                "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
                "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
                "<< /Length " + contenu.getBytes(latin1).length + " >>\nstream\n" + contenu + "endstream",
                "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        };
        StringBuilder sb = new StringBuilder("%PDF-1.4\n");
        int[] positions = new int[objets.length];
        for (int i = 0; i < objets.length; i++) {
            positions[i] = sb.toString().getBytes(latin1).length;
            sb.append(i + 1).append(" 0 obj\n").append(objets[i]).append("\nendobj\n");
        }
        int xref = sb.toString().getBytes(latin1).length;
        sb.append("xref\n0 ").append(objets.length + 1).append("\n0000000000 65535 f \n");
        for (int p : positions) sb.append(String.format(java.util.Locale.ROOT, "%010d 00000 n \n", p));
        sb.append("trailer\n<< /Size ").append(objets.length + 1).append(" /Root 1 0 R >>\nstartxref\n")
                .append(xref).append("\n%%EOF\n");
        return sb.toString().getBytes(latin1);
    }

    private static String echapper(String s) {
        return s.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)");
    }
}
