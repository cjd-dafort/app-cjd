package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-001, SC-005 : éditeurs et administrateurs gèrent les actions ; seul l'administrateur supprime. */
class ActionAuthorizationsTests extends ActionIntegrationTest {

    private static final String ID = "/00000000-0000-7000-8000-000000000000";

    private static final String[][] ROUTES = {
        {"GET", "/api/admin/actions", ""},
        {"POST", "/api/admin/actions", "{}"},
        {"GET", "/api/admin/actions" + ID, ""},
        {"PUT", "/api/admin/actions" + ID, "{}"},
        {"DELETE", "/api/admin/actions" + ID, ""},
        {"POST", "/api/admin/actions" + ID + "/publish", "{\"version\":0}"},
        {"POST", "/api/admin/actions" + ID + "/unpublish", "{\"version\":0}"},
        {"PUT", "/api/admin/actions" + ID + "/featured", "{\"version\":0,\"featured\":true}"},
        {"GET", "/api/admin/actions" + ID + "/preview?lang=fr", ""},
        {"PUT", "/api/admin/actions/order", "{\"schoolYear\":2025,\"ids\":[]}"},
        {"POST", "/api/admin/actions/export.xlsx", "{\"ids\":[]}"},
        {"POST", "/api/admin/actions/export.pdf", "{\"ids\":[]}"},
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
    void treasurerGets403OnAllRoutes() {
        var treasurer = openSession("TREASURER").browser();
        for (var route : ROUTES) {
            assertThat(treasurer.call(route[0], route[1], route[2]).status())
                    .as(route[0] + " " + route[1])
                    .isEqualTo(403);
        }
    }

    @Test
    void editorCreatesAndPublishesButCannotDelete() {
        var editor = openSession("EDITOR").browser();
        var id = createAndPublish(editor, publishable("Journée d'orientation"));

        var response = editor.call("DELETE", "/api/admin/actions/" + id, "");

        assertThat(response.status()).isEqualTo(403);
        assertThat(publicTitles("fr", 2025)).containsExactly("Journée d'orientation");
        assertThat(json(list(editor)).get("canDelete").asBoolean()).isFalse();
    }

    @Test
    void editorGets403OnDeleteEvenForUnknownAction() {
        var editor = openSession("EDITOR").browser();
        assertThat(editor.call("DELETE", "/api/admin/actions" + ID, "").status())
                .isEqualTo(403);
    }

    @Test
    void editorExportsTheListedActionsAndTheExportIsLogged() {
        var editor = openSession("EDITOR").browser();
        var id = createAndPublish(editor, publishable("Journée d'orientation"));

        for (var format : new String[] {"xlsx", "pdf"}) {
            var response = editor.call("POST", "/api/admin/actions/export." + format, "{\"ids\":[\"" + id + "\"]}");
            assertThat(response.status()).as(format).isEqualTo(200);
        }

        assertThat(auditLogLabels("actions.exported")).hasSize(2);
    }

    @Test
    void adminDeletesAction() {
        var admin = openSession("ADMIN").browser();
        var id = createAndPublish(admin, publishable("Journée d'orientation"));
        assertThat(json(list(admin)).get("canDelete").asBoolean()).isTrue();

        expected(admin.call("DELETE", "/api/admin/actions/" + id, ""), HttpStatus.NO_CONTENT);

        expected(readAdmin(admin, id), HttpStatus.NOT_FOUND);
        assertThat(publicTitles("fr", 2025)).isEmpty();
        assertThat(auditLogLabels("action.deleted")).containsExactly("Action « Journée d'orientation » : supprimée");
    }
}
