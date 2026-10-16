package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** R-13 : lecture ADMIN + EDITOR, écriture ADMIN ; la lecture publique n'exige aucune session. */
class AboutAuthorizationTests extends AboutIntegrationTest {

    @Test
    void withoutSessionAdminRoutesRespondWith401() {
        assertThat(browser().get("/api/admin/about").status()).isEqualTo(401);
        assertThat(browser().put("/api/admin/about", "{}").status()).isEqualTo(401);
    }

    @Test
    void editorReadsButCannotWrite() {
        var editor = openSession("EDITOR").browser();

        expected(editor.get("/api/admin/about"), HttpStatus.OK);
        expected(editor.put("/api/admin/about", filledInput().version(0).json()), HttpStatus.FORBIDDEN);
        // 403 avant toute lecture du corps : une saisie invalide ne change pas la réponse.
        expected(editor.put("/api/admin/about", "{\"version\":\"pas un nombre\"}"), HttpStatus.FORBIDDEN);
        assertThat(publicAbout("fr").get("title").isNull()).isTrue();
    }

    @Test
    void publicReadNeedsNoSessionButNeedsAKnownLanguage() {
        expected(browser().get("/api/public/about?lang=fr"), HttpStatus.OK);
        expected(browser().get("/api/public/about?lang=de"), HttpStatus.BAD_REQUEST);
        expected(browser().get("/api/public/about"), HttpStatus.BAD_REQUEST);
    }

    @Test
    void publicResponseIsCacheableForThirtySeconds() {
        var response = browser().get("/api/public/about?lang=fr");

        assertThat(response.header("Cache-Control")).contains("max-age=30").contains("public");
    }
}
