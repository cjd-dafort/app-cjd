package mr.cjd.site.settings;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** FR-001, SC-005 : routes réservées à l'administrateur (le test générique de 001 couvre aussi ces routes). */
class SettingsAuthorizationsTests extends SettingsIntegrationTest {

    private static final String BODY = "{\"values\":{\"donation_bankily\":\"22334455\"}}";

    @Test
    void withoutSessionEverythingIsRejectedWith401() {
        var visitor = browser();
        assertThat(visitor.get("/api/admin/settings").status()).isEqualTo(401);
        assertThat(visitor.put("/api/admin/settings", BODY).status()).isEqualTo(401);
    }

    @Test
    void editorIsRejectedWith403OnBothRoutes() {
        var editor = openSession("EDITOR").browser();
        assertThat(editor.get("/api/admin/settings").status()).isEqualTo(403);
        assertThat(editor.put("/api/admin/settings", BODY).status()).isEqualTo(403);
        assertThat(dbValue("donation_bankily")).isNull();
    }

    @Test
    void adminCanReadAndResponseGroupsSettings() {
        var response = admin().get("/api/admin/settings");

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.body())
                .contains("\"group\":\"DONATIONS\"", "\"group\":\"SOCIAL\"", "\"key\":\"donation_bankily\"")
                .contains("\"fieldsToComplete\":15");
    }

    @Test
    void putWithoutCsrfTokenIsRejected() {
        var session = openSession("ADMIN").browser();
        assertThat(session.postWithoutCsrf("/api/admin/settings", BODY).status())
                .isIn(401, 403, 405);
    }
}
