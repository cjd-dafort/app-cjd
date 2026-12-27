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
public class TestHttpClient {

    public record Reply(int status, String body, java.net.http.HttpHeaders headers) {
        public String header(String name) {
            return headers.firstValue(name).orElse(null);
        }
    }

    private final String base;
    private String clientAddress;
    private String userAgent;
    private final CookieManager cookies = new CookieManager();
    private final HttpClient client;

    public TestHttpClient(int port) {
        this.base = "http://localhost:" + port;
        this.client = HttpClient.newBuilder().cookieHandler(cookies).build();
    }

    /** Simule un visiteur derrière le proxy : Caddy renseigne `X-Forwarded-For` avec l'adresse du visiteur. */
    public TestHttpClient fromIp(String ip) {
        this.clientAddress = ip;
        return this;
    }

    /** En-tête du navigateur simulé. */
    public TestHttpClient withUserAgent(String value) {
        this.userAgent = value;
        return this;
    }

    public Reply get(String path) {
        return send(HttpRequest.newBuilder(URI.create(base + path)).GET());
    }

    /** Réponse binaire (image) : statut, octets et en-têtes. */
    public record BytesReply(int status, byte[] bytes, java.net.http.HttpHeaders headers) {
        public String header(String name) {
            return headers.firstValue(name).orElse(null);
        }
    }

    public BytesReply getBytes(String path) {
        try {
            var response = client.send(
                    HttpRequest.newBuilder(URI.create(base + path)).GET().build(),
                    HttpResponse.BodyHandlers.ofByteArray());
            return new BytesReply(response.statusCode(), response.body(), response.headers());
        } catch (IOException e) {
            throw new IllegalStateException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }

    public Reply post(String path, String json) {
        return write("POST", path, json);
    }

    public Reply put(String path, String json) {
        return write("PUT", path, json);
    }

    public Reply patch(String path, String json) {
        return write("PATCH", path, json);
    }

    /** Appel générique (avec jeton CSRF), pour parcourir toutes les routes d'un coup. */
    public Reply call(String method, String path, String json) {
        return write(method, path, json);
    }

    /** PUT multipart (un seul fichier), avec jeton CSRF : remplacement d'un fichier (SPEC 015, convention). */
    public Reply putFile(String path, String field, String fileName, String typeMime, byte[] content) {
        return sendFile("PUT", path, field, fileName, typeMime, content);
    }

    /** POST multipart (un seul fichier), avec jeton CSRF : téléversement d'un fichier comme le fait le navigateur. */
    public Reply postFile(String path, String field, String fileName, String typeMime, byte[] content) {
        return sendFile("POST", path, field, fileName, typeMime, content);
    }

    private Reply sendFile(String method, String path, String field, String fileName, String typeMime, byte[] content) {
        var boundary = "----cjd" + System.nanoTime();
        var head = ("--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + field + "\"; filename=\""
                        + fileName + "\"\r\nContent-Type: " + typeMime + "\r\n\r\n")
                .getBytes(StandardCharsets.UTF_8);
        var queue = ("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8);
        var body = new byte[head.length + content.length + queue.length];
        System.arraycopy(head, 0, body, 0, head.length);
        System.arraycopy(content, 0, body, head.length, content.length);
        System.arraycopy(queue, 0, body, head.length + content.length, queue.length);
        return send(HttpRequest.newBuilder(URI.create(base + path))
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .header("X-XSRF-TOKEN", csrfToken())
                .method(method, HttpRequest.BodyPublishers.ofByteArray(body)));
    }

    /** POST multipart avec des champs texte en plus du fichier (ex. l'emplacement d'un média), avec jeton CSRF. */
    public Reply postFile(
            String path,
            java.util.Map<String, String> fields,
            String fileField,
            String fileName,
            String typeMime,
            byte[] content) {
        var boundary = "----cjd" + System.nanoTime();
        var output = new java.io.ByteArrayOutputStream();
        for (var field : fields.entrySet()) {
            output.writeBytes(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + field.getKey()
                            + "\"\r\n\r\n" + field.getValue() + "\r\n")
                    .getBytes(StandardCharsets.UTF_8));
        }
        output.writeBytes(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + fileField
                        + "\"; filename=\"" + fileName + "\"\r\nContent-Type: " + typeMime + "\r\n\r\n")
                .getBytes(StandardCharsets.UTF_8));
        output.writeBytes(content);
        output.writeBytes(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        return send(HttpRequest.newBuilder(URI.create(base + path))
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .header("X-XSRF-TOKEN", csrfToken())
                .POST(HttpRequest.BodyPublishers.ofByteArray(output.toByteArray())));
    }

    /** POST d'un formulaire classique (sans JavaScript), sans session ni jeton : le navigateur ne suit pas la redirection. */
    public Reply postForm(String path, java.util.Map<String, String> fields) {
        var body = new StringBuilder();
        for (var field : fields.entrySet()) {
            if (body.length() > 0) {
                body.append('&');
            }
            body.append(java.net.URLEncoder.encode(field.getKey(), StandardCharsets.UTF_8))
                    .append('=')
                    .append(java.net.URLEncoder.encode(field.getValue(), StandardCharsets.UTF_8));
        }
        return send(HttpRequest.newBuilder(URI.create(base + path))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(body.toString(), StandardCharsets.UTF_8)));
    }

    /** POST sans jeton CSRF, pour vérifier que l'API le refuse. */
    public Reply postWithoutCsrf(String path, String json) {
        return send(HttpRequest.newBuilder(URI.create(base + path))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8)));
    }

    /** PUT sans jeton CSRF, pour vérifier que l'API le refuse. */
    public Reply putWithoutCsrf(String path, String json) {
        return send(HttpRequest.newBuilder(URI.create(base + path))
                .header("Content-Type", "application/json")
                .PUT(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8)));
    }

    /** Écriture avec n'importe quel verbe mais sans jeton CSRF, pour vérifier que l'API la refuse. */
    public Reply withoutCsrf(String method, String path, String json) {
        return send(HttpRequest.newBuilder(URI.create(base + path))
                .header("Content-Type", "application/json")
                .method(method, HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8)));
    }

    /** POST avec jeton CSRF dont la réponse est un fichier (exports, SPEC 011.2). */
    public BytesReply postForBytes(String path, String json) {
        try {
            var response = client.send(
                    HttpRequest.newBuilder(URI.create(base + path))
                            .header("Content-Type", "application/json")
                            .header("X-XSRF-TOKEN", csrfToken())
                            .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
                            .build(),
                    HttpResponse.BodyHandlers.ofByteArray());
            return new BytesReply(response.statusCode(), response.body(), response.headers());
        } catch (IOException e) {
            throw new IllegalStateException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }

    private Reply write(String method, String path, String json) {
        var httpRequest = HttpRequest.newBuilder(URI.create(base + path))
                .header("Content-Type", "application/json")
                .header("X-XSRF-TOKEN", csrfToken())
                .method(method, HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8));
        return send(httpRequest);
    }

    /** Premier appel pour obtenir le cookie XSRF-TOKEN, comme le fait l'application Angular au démarrage. */
    private String csrfToken() {
        if (cookie("XSRF-TOKEN") == null) {
            get("/api/auth/me");
        }
        return cookie("XSRF-TOKEN");
    }

    public String cookie(String name) {
        return cookies.getCookieStore().getCookies().stream()
                .filter(c -> c.getName().equals(name))
                .map(HttpCookie::getValue)
                .findFirst()
                .orElse(null);
    }

    private Reply send(HttpRequest.Builder httpRequest) {
        if (clientAddress != null) {
            httpRequest.header("X-Forwarded-For", clientAddress);
        }
        if (userAgent != null) {
            httpRequest.header("User-Agent", userAgent);
        }
        try {
            var response = client.send(httpRequest.build(), HttpResponse.BodyHandlers.ofString());
            return new Reply(response.statusCode(), response.body(), response.headers());
        } catch (IOException | InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }
}
