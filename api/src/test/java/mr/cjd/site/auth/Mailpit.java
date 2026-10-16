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
    private static final Pattern LINK = Pattern.compile("/login/link/([A-Za-z0-9_-]{43})");

    private final String base;
    private final HttpClient client = HttpClient.newHttpClient();

    public Mailpit(String host, int portHttp) {
        this.base = "http://" + host + ":" + portHttp;
    }

    public void deleteAll() {
        send(HttpRequest.newBuilder(URI.create(base + "/api/v1/messages")).DELETE());
    }

    /** Identifiants des messages envoyés à cette adresse, du plus récent au plus ancien. */
    public List<String> messagesFor(String address) {
        var httpRequest = URLEncoder.encode("to:\"" + address + "\"", StandardCharsets.UTF_8);
        var json = send(HttpRequest.newBuilder(URI.create(base + "/api/v1/search?query=" + httpRequest))
                .GET());
        var ids = new ArrayList<String>();
        var m = ID.matcher(json);
        while (m.find()) {
            ids.add(m.group(1));
        }
        return ids;
    }

    /** Attend (au plus 10 s) d'avoir reçu {@code expected} messages pour cette adresse. */
    public List<String> wait(String address, int expected) {
        var limit = System.nanoTime() + 10_000_000_000L;
        List<String> ids;
        do {
            ids = messagesFor(address);
            if (ids.size() >= expected) {
                return ids;
            }
            pause(100);
        } while (System.nanoTime() < limit);
        throw new AssertionError("Attendu %d e-mail(s) pour %s, reçu %d".formatted(expected, address, ids.size()));
    }

    /** Vérifie qu'aucun e-mail n'arrive (attente courte : l'envoi est asynchrone). */
    public void verifyNone(String address) {
        pause(1500);
        var ids = messagesFor(address);
        if (!ids.isEmpty()) {
            throw new AssertionError("Aucun e-mail attendu pour %s, reçu %d".formatted(address, ids.size()));
        }
    }

    public String content(String id) {
        return send(HttpRequest.newBuilder(URI.create(base + "/api/v1/message/" + id))
                .GET());
    }

    /** Jeton du lien contenu dans un message. */
    public String token(String id) {
        var m = LINK.matcher(content(id));
        if (!m.find()) {
            throw new AssertionError("Aucun lien de connexion dans le message " + id);
        }
        return m.group(1);
    }

    private String send(HttpRequest.Builder httpRequest) {
        try {
            return client.send(httpRequest.build(), HttpResponse.BodyHandlers.ofString())
                    .body();
        } catch (IOException | InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }

    private static void pause(long milliseconds) {
        try {
            Thread.sleep(milliseconds);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
