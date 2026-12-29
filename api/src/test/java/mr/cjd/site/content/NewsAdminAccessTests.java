package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/**
 * Constitution (règles vérifiables) : chaque route d'administration des actualités exige une session (401 sans). Aucune
 * n'est réservée à l'administrateur ; le trésorier n'en a aucune (403).
 */
class NewsAdminAccessTests extends NewsIntegrationTest {

    private static final String ID = "/00000000-0000-7000-8000-000000000000";

    private static final String[][] ROUTES = {
        {"GET", "/api/admin/news", ""},
        {"POST", "/api/admin/news", "{}"},
        {"GET", "/api/admin/news" + ID, ""},
        {"PUT", "/api/admin/news" + ID, "{}"},
        {"DELETE", "/api/admin/news" + ID, ""},
        {"POST", "/api/admin/news" + ID + "/publish", "{\"version\":0}"},
        {"POST", "/api/admin/news" + ID + "/schedule", "{\"version\":0}"},
        {"POST", "/api/admin/news" + ID + "/unschedule", "{\"version\":0}"},
        {"POST", "/api/admin/news" + ID + "/discard-draft", "{\"version\":0}"},
        {"POST", "/api/admin/news" + ID + "/unpublish", "{\"version\":0}"},
        {"GET", "/api/admin/news" + ID + "/share-preview?lang=fr", ""},
        {"POST", "/api/admin/news/preview-body", "{\"markdown\":\"a\"}"},
        {"POST", "/api/admin/news/export.xlsx", "{\"ids\":[]}"},
        {"POST", "/api/admin/news/export.pdf", "{\"ids\":[]}"},
    };

    @Test
    void withoutSessionAllRoutesRespondWith401() {
        for (var route : ROUTES) {
            assertThat(browser().call(route[0], route[1], route[2]).status())
                    .as(route[0] + " " + route[1])
                    .isEqualTo(401);
        }
    }

    @Test
    void treasurerGets403OnExports() {
        var treasurer = openSession("TREASURER").browser();
        for (var path : new String[] {"/api/admin/news/export.xlsx", "/api/admin/news/export.pdf"}) {
            assertThat(treasurer.call("POST", path, "{\"ids\":[]}").status())
                    .as(path)
                    .isEqualTo(403);
        }
    }

    @Test
    void editorExportsTheListedNews() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, publishable("Rentrée"));
        for (var format : new String[] {"xlsx", "pdf"}) {
            var reply = editor.call("POST", "/api/admin/news/export." + format, "{\"ids\":[\"" + id + "\"]}");
            assertThat(reply.status()).as(format).isEqualTo(200);
        }
    }

    @Test
    void adminAndEditorManageNews() {
        for (var role : new String[] {"ADMIN", "EDITOR"}) {
            var browser = openSession(role).browser();
            expected(browser.get("/api/admin/news"), HttpStatus.OK);
        }
    }

    @Test
    void publicRoutesNeedNoSession() {
        expected(publicList("fr"), HttpStatus.OK);
        expected(publicList("xx"), HttpStatus.BAD_REQUEST);
    }
}
