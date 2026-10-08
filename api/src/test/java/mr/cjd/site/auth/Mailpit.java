package mr.cjd.site.auth;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/** Lit les e-mails capturés par Mailpit (API HTTP sur le port 8025 du conteneur). */
public class Mailpit {

    private static final Pattern ID = Pattern.compile("\"ID\":\"([^\"]+)\"");
    private static final Pattern LIEN = Pattern.compile("/connexion/lien/([A-Za-z0-9_-]{43})");

    private final String base;
    private final HttpClient client = HttpClient.newHttpClient();

    public Mailpit(String hote, int portHttp) {
        this.base = "http://" + hote + ":" + portHttp;
    }

    public void toutSupprimer() {
        envoyer(HttpRequest.newBuilder(URI.create(base + "/api/v1/messages")).DELETE());
    }

    /** Identifiants des messages envoyés à cette adresse, du plus récent au plus ancien. */
    public List<String> messagesPour(String adresse) {
        var requete = URLEncoder.encode("to:\"" + adresse + "\"", StandardCharsets.UTF_8);
        var json = envoyer(HttpRequest.newBuilder(URI.create(base + "/api/v1/search?query=" + requete))
                .GET());
        var ids = new ArrayList<String>();
        var m = ID.matcher(json);
        while (m.find()) {
            ids.add(m.group(1));
        }
        return ids;
    }

    /** Attend (au plus 10 s) d'avoir reçu {@code attendus} messages pour cette adresse. */
    public List<String> attendre(String adresse, int attendus) {
        var limite = System.nanoTime() + 10_000_000_000L;
        List<String> ids;
        do {
            ids = messagesPour(adresse);
            if (ids.size() >= attendus) {
                return ids;
            }
            pause(100);
        } while (System.nanoTime() < limite);
        throw new AssertionError("Attendu %d e-mail(s) pour %s, reçu %d".formatted(attendus, adresse, ids.size()));
    }

    /** Vérifie qu'aucun e-mail n'arrive (attente courte : l'envoi est asynchrone). */
    public void verifierAucun(String adresse) {
        pause(1500);
        var ids = messagesPour(adresse);
        if (!ids.isEmpty()) {
            throw new AssertionError("Aucun e-mail attendu pour %s, reçu %d".formatted(adresse, ids.size()));
        }
    }

    public String contenu(String id) {
        return envoyer(HttpRequest.newBuilder(URI.create(base + "/api/v1/message/" + id))
                .GET());
    }

    /** Jeton du lien contenu dans un message. */
    public String jeton(String id) {
        var m = LIEN.matcher(contenu(id));
        if (!m.find()) {
            throw new AssertionError("Aucun lien de connexion dans le message " + id);
        }
        return m.group(1);
    }

    private String envoyer(HttpRequest.Builder requete) {
        try {
            return client.send(requete.build(), HttpResponse.BodyHandlers.ofString())
                    .body();
        } catch (IOException | InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }

    private static void pause(long millisecondes) {
        try {
            Thread.sleep(millisecondes);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
