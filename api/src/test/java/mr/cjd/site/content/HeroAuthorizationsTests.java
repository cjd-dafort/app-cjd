package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-001, SC-005 : un administrateur ou un éditeur (SPEC 032) lit et modifie l'accroche ; un visiteur lit le publié, rien d'autre. */
class HeroAuthorizationsTests extends HeroIntegrationTest {

    private static final String[][] ROUTES_ADMIN = {
        {"GET", "/api/admin/hero", ""},
        {"PUT", "/api/admin/hero", "{\"version\":0}"},
        {"POST", "/api/admin/hero/publish", "{\"version\":0}"},
        {"GET", "/api/admin/hero/preview?lang=fr", ""},
    };

    @Test
    void withoutSessionAllAdminRoutesRespondWith401() {
        for (var route : ROUTES_ADMIN) {
            var response = browser().call(route[0], route[1], route[2]);
            assertThat(response.status()).as(route[0] + " " + route[1]).isEqualTo(401);
        }
    }

    @Test
    void treasurerGets403OnAllRoutes() {
        var treasurer = openSession("TREASURER").browser();
        for (var route : ROUTES_ADMIN) {
            var response = treasurer.call(route[0], route[1], route[2]);
            assertThat(response.status()).as(route[0] + " " + route[1]).isEqualTo(403);
        }
    }

    @Test
    void treasurerGets403EvenWithInvalidBody() {
        var treasurer = openSession("TREASURER").browser();

        // le 403 prime sur la validation du corps : le trésorier n'apprend rien sur la forme attendue
        assertThat(treasurer
                        .put("/api/admin/hero", "{\"title\":\"pas un objet\"}")
                        .status())
                .isEqualTo(403);
        assertThat(treasurer.put("/api/admin/hero", "pas du json").status()).isEqualTo(403);
        assertThat(treasurer.post("/api/admin/hero/publish", "{}").status()).isEqualTo(403);
    }

    @Test
    void treasurerDoesNotModifyHero() {
        var treasurer = openSession("TREASURER").browser();

        treasurer.put("/api/admin/hero", frenchInput().version(0).json());

        assertThat(jdbc.queryForObject("select title_fr is null and draft is null from hero", Boolean.class))
                .isTrue();
    }

    @Test
    void editorAccessesEverything() {
        var editor = openSession("EDITOR").browser();

        expected(readAdmin(editor), HttpStatus.OK);
        expected(editor.get("/api/admin/hero/preview?lang=fr"), HttpStatus.OK);
        expected(save(editor, frenchInput().version(0)), HttpStatus.OK);
    }

    @Test
    void adminAccessesEverything() {
        var admin = openSession("ADMIN").browser();

        expected(readAdmin(admin), HttpStatus.OK);
        expected(admin.get("/api/admin/hero/preview?lang=fr"), HttpStatus.OK);
        expected(save(admin, frenchInput().version(0)), HttpStatus.OK);
    }

    @Test
    void readingPublishedWithoutSessionIsOpen() {
        assertThat(readPublic("fr").status()).isEqualTo(200);
    }

    @Test
    void withoutCsrfTokenSavingIsRejected() {
        var admin = openSession("ADMIN").browser();

        var response = admin.postWithoutCsrf("/api/admin/hero/publish", "{\"version\":0}");

        assertThat(response.status()).isEqualTo(403);
    }
}
