package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-001, SC-006 : seul un administrateur lit ou modifie le constat ; un visiteur ne lit que le publié. */
class FindingsAuthorizationsTests extends FindingsIntegrationTest {

    private static final String[][] ROUTES_ADMIN = {
        {"GET", "/api/admin/findings", ""},
        {"PUT", "/api/admin/findings", "{\"version\":0}"},
        {"POST", "/api/admin/findings/publish", "{\"version\":0}"},
        {"GET", "/api/admin/findings/preview?lang=fr", ""},
    };

    @Test
    void withoutSessionAllAdminRoutesRespondWith401() {
        for (var route : ROUTES_ADMIN) {
            assertThat(browser().call(route[0], route[1], route[2]).status())
                    .as(route[0] + " " + route[1])
                    .isEqualTo(401);
        }
    }

    @Test
    void editorGets403OnAllRoutes() {
        var editor = openSession("EDITOR").browser();
        for (var route : ROUTES_ADMIN) {
            var response = editor.call(route[0], route[1], route[2]);
            assertThat(response.status()).as(route[0] + " " + route[1]).isEqualTo(403);
            assertThat(response.body()).contains("Accès réservé aux administrateurs");
        }
    }

    @Test
    void editorGets403EvenWithInvalidBody() {
        var editor = openSession("EDITOR").browser();

        assertThat(editor.put("/api/admin/findings", "{\"keyFigures\":\"pas une liste\"}")
                        .status())
                .isEqualTo(403);
        assertThat(editor.put("/api/admin/findings", "pas du json").status()).isEqualTo(403);
        assertThat(editor.post("/api/admin/findings/publish", "{}").status()).isEqualTo(403);
    }

    @Test
    void editorDoesNotModifyFindings() {
        var editor = openSession("EDITOR").browser();

        editor.put("/api/admin/findings", publishableInput().version(0).json());

        assertThat(jdbc.queryForObject("select draft is null and title_fr is null from findings", Boolean.class))
                .isTrue();
    }

    @Test
    void adminAccessesEverything() {
        var admin = openSession("ADMIN").browser();

        expected(readAdmin(admin), HttpStatus.OK);
        expected(admin.get("/api/admin/findings/preview?lang=fr"), HttpStatus.OK);
        expected(save(admin, publishableInput().version(0)), HttpStatus.OK);
    }

    @Test
    void publicReadIsOpen() {
        expected(readPublic("fr"), HttpStatus.OK);
        expected(readPublic("ar"), HttpStatus.OK);
        expected(readPublic("de"), HttpStatus.BAD_REQUEST);
    }

    @Test
    void withoutCsrfTokenSavingIsRejected() {
        var admin = openSession("ADMIN").browser();

        assertThat(admin.putWithoutCsrf(
                                "/api/admin/findings",
                                publishableInput().version(0).json())
                        .status())
                .isEqualTo(403);
        assertThat(jdbc.queryForObject("select draft is null from findings", Boolean.class))
                .isTrue();
    }

    @Test
    void withoutCsrfTokenPublishingIsRejected() {
        var admin = openSession("ADMIN").browser();

        assertThat(admin.postWithoutCsrf("/api/admin/findings/publish", "{\"version\":0}")
                        .status())
                .isEqualTo(403);
    }
}
