package mr.cjd.site.auth;

import java.io.IOException;
import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;

/** Navigateur de test : garde les cookies (SESSION, XSRF-TOKEN) et renvoie le jeton CSRF comme Angular. */
public class ClientHttp {

    public record Reponse(int statut, String corps, java.net.http.HttpHeaders entetes) {
        public String entete(String nom) {
            return entetes.firstValue(nom).orElse(null);
        }
    }

    private final String base;
    private String adresseClient;
    private final CookieManager cookies = new CookieManager();
    private final HttpClient client;

    public ClientHttp(int port) {
        this.base = "http://localhost:" + port;
        this.client = HttpClient.newBuilder().cookieHandler(cookies).build();
    }

    /** Simule un visiteur derrière le proxy : Caddy renseigne `X-Forwarded-For` avec l'adresse du visiteur. */
    public ClientHttp depuisIp(String ip) {
        this.adresseClient = ip;
        return this;
    }

    public Reponse get(String chemin) {
        return envoyer(HttpRequest.newBuilder(URI.create(base + chemin)).GET());
    }

    /** Réponse binaire (image) : statut, octets et en-têtes. */
    public record ReponseOctets(int statut, byte[] octets, java.net.http.HttpHeaders entetes) {
        public String entete(String nom) {
            return entetes.firstValue(nom).orElse(null);
        }
    }

    public ReponseOctets getOctets(String chemin) {
        try {
            var reponse = client.send(
                    HttpRequest.newBuilder(URI.create(base + chemin)).GET().build(),
                    HttpResponse.BodyHandlers.ofByteArray());
            return new ReponseOctets(reponse.statusCode(), reponse.body(), reponse.headers());
        } catch (IOException e) {
            throw new IllegalStateException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }

    public Reponse post(String chemin, String json) {
        return ecrire("POST", chemin, json);
    }

    public Reponse put(String chemin, String json) {
        return ecrire("PUT", chemin, json);
    }

    public Reponse patch(String chemin, String json) {
        return ecrire("PATCH", chemin, json);
    }

    /** Appel générique (avec jeton CSRF), pour parcourir toutes les routes d'un coup. */
    public Reponse appeler(String methode, String chemin, String json) {
        return ecrire(methode, chemin, json);
    }

    /** POST multipart (un seul fichier), avec jeton CSRF : téléversement d'un fichier comme le fait le navigateur. */
    public Reponse postFichier(String chemin, String champ, String nomFichier, String typeMime, byte[] contenu) {
        var frontiere = "----cjd" + System.nanoTime();
        var tete = ("--" + frontiere + "\r\nContent-Disposition: form-data; name=\"" + champ + "\"; filename=\""
                        + nomFichier + "\"\r\nContent-Type: " + typeMime + "\r\n\r\n")
                .getBytes(StandardCharsets.UTF_8);
        var queue = ("\r\n--" + frontiere + "--\r\n").getBytes(StandardCharsets.UTF_8);
        var corps = new byte[tete.length + contenu.length + queue.length];
        System.arraycopy(tete, 0, corps, 0, tete.length);
        System.arraycopy(contenu, 0, corps, tete.length, contenu.length);
        System.arraycopy(queue, 0, corps, tete.length + contenu.length, queue.length);
        return envoyer(HttpRequest.newBuilder(URI.create(base + chemin))
                .header("Content-Type", "multipart/form-data; boundary=" + frontiere)
                .header("X-XSRF-TOKEN", jetonCsrf())
                .POST(HttpRequest.BodyPublishers.ofByteArray(corps)));
    }

    /** POST multipart avec des champs texte en plus du fichier (ex. l'emplacement d'un média), avec jeton CSRF. */
    public Reponse postFichier(
            String chemin,
            java.util.Map<String, String> champs,
            String champFichier,
            String nomFichier,
            String typeMime,
            byte[] contenu) {
        var frontiere = "----cjd" + System.nanoTime();
        var sortie = new java.io.ByteArrayOutputStream();
        for (var champ : champs.entrySet()) {
            sortie.writeBytes(("--" + frontiere + "\r\nContent-Disposition: form-data; name=\"" + champ.getKey()
                            + "\"\r\n\r\n" + champ.getValue() + "\r\n")
                    .getBytes(StandardCharsets.UTF_8));
        }
        sortie.writeBytes(("--" + frontiere + "\r\nContent-Disposition: form-data; name=\"" + champFichier
                        + "\"; filename=\"" + nomFichier + "\"\r\nContent-Type: " + typeMime + "\r\n\r\n")
                .getBytes(StandardCharsets.UTF_8));
        sortie.writeBytes(contenu);
        sortie.writeBytes(("\r\n--" + frontiere + "--\r\n").getBytes(StandardCharsets.UTF_8));
        return envoyer(HttpRequest.newBuilder(URI.create(base + chemin))
                .header("Content-Type", "multipart/form-data; boundary=" + frontiere)
                .header("X-XSRF-TOKEN", jetonCsrf())
                .POST(HttpRequest.BodyPublishers.ofByteArray(sortie.toByteArray())));
    }

    /** POST sans jeton CSRF, pour vérifier que l'API le refuse. */
    public Reponse postSansCsrf(String chemin, String json) {
        return envoyer(HttpRequest.newBuilder(URI.create(base + chemin))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8)));
    }

    private Reponse ecrire(String methode, String chemin, String json) {
        var requete = HttpRequest.newBuilder(URI.create(base + chemin))
                .header("Content-Type", "application/json")
                .header("X-XSRF-TOKEN", jetonCsrf())
                .method(methode, HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8));
        return envoyer(requete);
    }

    /** Premier appel pour obtenir le cookie XSRF-TOKEN, comme le fait l'application Angular au démarrage. */
    private String jetonCsrf() {
        if (cookie("XSRF-TOKEN") == null) {
            get("/api/auth/moi");
        }
        return cookie("XSRF-TOKEN");
    }

    public String cookie(String nom) {
        return cookies.getCookieStore().getCookies().stream()
                .filter(c -> c.getName().equals(nom))
                .map(HttpCookie::getValue)
                .findFirst()
                .orElse(null);
    }

    private Reponse envoyer(HttpRequest.Builder requete) {
        if (adresseClient != null) {
            requete.header("X-Forwarded-For", adresseClient);
        }
        try {
            var reponse = client.send(requete.build(), HttpResponse.BodyHandlers.ofString());
            return new Reponse(reponse.statusCode(), reponse.body(), reponse.headers());
        } catch (IOException | InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }
}
