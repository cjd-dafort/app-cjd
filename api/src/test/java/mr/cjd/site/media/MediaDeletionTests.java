package mr.cjd.site.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.common.Language;
import mr.cjd.site.media.api.MediaApi;
import mr.cjd.site.media.api.UsageMedia;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** US5 : supprimer un média libre, jamais un média utilisé (FR-011, SC-006). */
class MediaDeletionTests extends MediaIntegrationTest {

    @Autowired
    private MediaApi api;

    private TestHttpClient.Reply photo(TestHttpClient browser) {
        return uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(1200, 800)), "ACTION");
    }

    @Test
    void usedMediaCannotBeDeleted() {
        var browser = openSession("EDITOR").browser();
        var id = idDe(photo(browser));
        usages.declare(id, new UsageMedia("ACTION", "42", "Distribution de fournitures"));
        usages.declare(id, new UsageMedia("MEMBER", "7", "Salou Camara"));
        var before = storedFiles();

        var response = browser.call("DELETE", "/api/admin/media/" + id, "");

        assertStatus(response, HttpStatus.CONFLICT);
        assertThat(response.body())
                .contains("Cette photo est encore utilisée par : Distribution de fournitures, Salou Camara.")
                .contains("\"type\":\"ACTION\"")
                .contains("\"contentId\":\"42\"")
                .contains("\"label\":\"Distribution de fournitures\"")
                .contains("\"type\":\"MEMBER\"");
        assertThat(storedFiles()).isEqualTo(before);
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isEqualTo(1);
        assertThat(auditLogActions()).doesNotContain("media.deleted");
    }

    @Test
    void deletingFreeMediaErasesFilesAndRow() {
        var editor = openSession("EDITOR");
        var created = photo(editor.browser());
        var id = idDe(created);
        assertThat(storedFiles()).anyMatch(c -> c.startsWith("private/") && c.endsWith("-apercu.jpg"));

        var response = editor.browser().call("DELETE", "/api/admin/media/" + id, "");

        assertStatus(response, HttpStatus.NO_CONTENT);
        assertThat(storedFiles())
                .as("original, aperçu complet et toutes les versions")
                .isEmpty();
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isZero();
        assertThat(auditLogActions()).contains("media.deleted");
        assertThat(jdbc.queryForObject("select user_id from audit_log where action = 'media.deleted'", UUID.class))
                .isEqualTo(editor.id());
    }

    @Test
    void publicAddressNoLongerRespondsAfterDeletion() {
        var browser = openSession("EDITOR").browser();
        var id = idDe(photo(browser));
        var exposed = storedFiles().stream()
                .filter(c -> !c.startsWith("private/"))
                .findFirst()
                .orElseThrow();
        assertThat(browser().getBytes("/media/" + exposed).status()).isEqualTo(200);

        browser.call("DELETE", "/api/admin/media/" + id, "");

        assertThat(browser().getBytes("/media/" + exposed).status()).isNotEqualTo(200);
        assertThat(browser.get("/api/admin/media/" + id).status()).isEqualTo(404);
    }

    @Test
    void publicApiNeverReturnsDeletedImage() {
        var browser = openSession("EDITOR").browser();
        var id = idDe(photo(browser));
        assertThat(api.image(id, Language.FR).src()).isNotEmpty();

        browser.call("DELETE", "/api/admin/media/" + id, "");

        assertThatThrownBy(() -> api.image(id, Language.FR)).isInstanceOf(IllegalArgumentException.class);
        assertThat(api.withoutFrDescription(java.util.List.of(id))).isEmpty(); // inconnu : ignoré
    }

    @Test
    void deletingSvgLogoDeletesOnlyItsFile() {
        var browser = openSession("EDITOR").browser();
        var id = idDe(send(browser, ImageFactory.cleanSvg(), "logo.svg", "image/svg+xml", "PARTNER_LOGO"));
        assertThat(storedFiles()).hasSize(1);

        assertStatus(browser.call("DELETE", "/api/admin/media/" + id, ""), HttpStatus.NO_CONTENT);

        assertThat(storedFiles()).isEmpty();
    }

    @Test
    void sessionIsNeededAndMediaMustExist() {
        var id = idDe(photo(openSession("EDITOR").browser()));

        assertThat(browser().call("DELETE", "/api/admin/media/" + id, "").status())
                .isEqualTo(401);
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isEqualTo(1);
        var unknown = openSession("EDITOR").browser().call("DELETE", "/api/admin/media/" + UUID.randomUUID(), "");
        assertStatus(unknown, HttpStatus.NOT_FOUND);
    }

    @Test
    void mediaBecomingFreeAgainCanBeDeleted() {
        var browser = openSession("EDITOR").browser();
        var id = idDe(photo(browser));
        usages.declare(id, new UsageMedia("ACTION", "42", "Une action"));
        assertStatus(browser.call("DELETE", "/api/admin/media/" + id, ""), HttpStatus.CONFLICT);

        usages.remove(id);

        assertStatus(browser.call("DELETE", "/api/admin/media/" + id, ""), HttpStatus.NO_CONTENT);
    }
}
