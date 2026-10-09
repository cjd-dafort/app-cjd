package mr.cjd.site.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.AuthIntegrationTest;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.media.infra.UploadLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/**
 * Base des tests d'intégration des médias : vrai PostgreSQL, volume de médias temporaire vidé avant chaque test, et
 * des raccourcis pour envoyer un fichier, lire ce qui est stocké et relire le journal d'activité.
 */
public abstract class MediaIntegrationTest extends AuthIntegrationTest {

    @Autowired
    private UploadLimiter uploadLimiter;

    /** Faux contenus qui « utilisent » un média (aucun module de contenu n'existe encore). */
    @Autowired
    protected FakeUsageProvider usages;

    @BeforeEach
    void mediaReset() throws IOException {
        uploadLimiter.reset();
        usages.reset();
        try (var walk = Files.walk(MEDIA)) {
            walk.sorted(Comparator.reverseOrder())
                    .filter(path -> !path.equals(MEDIA))
                    .forEach(path -> {
                        try {
                            Files.delete(path);
                        } catch (IOException e) {
                            throw new UncheckedIOException(e);
                        }
                    });
        }
    }

    protected static TestHttpClient.Reply send(
            TestHttpClient browser, byte[] content, String name, String type, String slot) {
        return browser.postFile("/api/admin/media", Map.of("slot", slot), "file", name, type, content);
    }

    protected static TestHttpClient.Reply uploadPhoto(TestHttpClient browser, byte[] jpeg, String slot) {
        return send(browser, jpeg, "photo.jpg", "image/jpeg", slot);
    }

    protected static void assertStatus(TestHttpClient.Reply response, HttpStatus expected) {
        assertThat(response.status()).as(response.body()).isEqualTo(expected.value());
    }

    /** Identifiant du média dans une réponse JSON de création (« "id":"…" »). */
    protected static UUID idDe(TestHttpClient.Reply response) {
        var m = java.util.regex.Pattern.compile("\"id\"\\s*:\\s*\"([0-9a-f-]{36})\"")
                .matcher(response.body());
        assertThat(m.find()).as(response.body()).isTrue();
        return UUID.fromString(m.group(1));
    }

    /** Version (verrou optimiste) d'un média dans une réponse JSON. */
    protected static int versionDe(TestHttpClient.Reply response) {
        var m = java.util.regex.Pattern.compile("\"version\"\\s*:\\s*(\\d+)").matcher(response.body());
        assertThat(m.find()).as(response.body()).isTrue();
        return Integer.parseInt(m.group(1));
    }

    /** Clés (chemins relatifs) de tous les fichiers du volume des médias, triées. */
    protected static List<String> storedFiles() {
        try (var walk = Files.walk(MEDIA)) {
            return walk.filter(Files::isRegularFile)
                    .map(path -> MEDIA.relativize(path).toString().replace('\\', '/'))
                    .sorted()
                    .toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    protected static byte[] content(String key) {
        try {
            return Files.readAllBytes(MEDIA.resolve(key));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    protected static Path path(String key) {
        return MEDIA.resolve(key);
    }

    /** Actions inscrites au journal (dans l'ordre), par exemple {@code media.sent}. */
    protected List<String> auditLogActions() {
        return jdbc.queryForList("select action from audit_log order by id", String.class);
    }

    protected List<String> auditLogLabels(String action) {
        return jdbc.queryForList("select label from audit_log where action = ? order by id", String.class, action);
    }
}
