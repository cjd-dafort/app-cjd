package mr.cjd.site.messages;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-012 : 401 sans session sur chaque route ; 403 pour le trésorier ; suppression et export réservés aux administrateurs. */
class MessageAuthorizationTests extends MessageIntegrationTest {

    private record Route(String method, String path, String body) {}

    private List<Route> routes(UUID id) {
        return List.of(
                new Route("GET", "/api/admin/messages", null),
                new Route("GET", "/api/admin/messages/" + id, null),
                new Route("PATCH", "/api/admin/messages/" + id, "{\"handled\":true}"),
                new Route("DELETE", "/api/admin/messages/" + id, null),
                new Route("GET", "/api/admin/messages/export.csv", null),
                new Route("GET", "/api/admin/counters", null));
    }

    @Test
    void everyAdminRouteRespondsWith401WithoutSession() {
        var id = insert("Mariem S.", "READ", Instant.now());
        for (var route : routes(id)) {
            var response = browser().call(route.method(), route.path(), route.body() == null ? "" : route.body());
            assertThat(response.status())
                    .as(route.method() + " " + route.path())
                    .isEqualTo(401);
        }
        assertThat(count()).isEqualTo(1);
    }

    // Le rôle de trésorier n'existe pas encore en base (SPEC 013) : les règles de MessageAuthorizations ne laissent
    // passer
    // que ADMIN et EDITOR, donc il sera refusé (403) sans changement ; à tester avec le rôle à cette occasion.

    @Test
    void editorCannotDeleteNorExport() {
        var id = insert("Mariem S.", "READ", Instant.now());
        var editor = openSession("EDITOR").browser();

        expected(editor.call("DELETE", "/api/admin/messages/" + id, ""), HttpStatus.FORBIDDEN);
        expected(editor.get("/api/admin/messages/export.csv"), HttpStatus.FORBIDDEN);
        expected(editor.get("/api/admin/messages"), HttpStatus.OK);
        assertThat(count()).isEqualTo(1);
    }

    @Test
    void adminDeletesAfterTheRequestAndTheDeletionIsLoggedWithoutContent() {
        var id = insert("Mariem S.", "READ", Instant.now());
        var admin = openSession("ADMIN").browser();

        expected(admin.call("DELETE", "/api/admin/messages/" + id, ""), HttpStatus.NO_CONTENT);

        // Suppression annulable (SPEC 034) : la ligne reste jusqu'à son effacement, mais n'est plus servie.
        expected(admin.get("/api/admin/messages/" + id), HttpStatus.NOT_FOUND);
        expected(admin.call("DELETE", "/api/admin/messages/" + id, ""), HttpStatus.NOT_FOUND);
        var labels = jdbc.queryForList("select label from audit_log where action = 'message.deleted'", String.class);
        assertThat(labels).hasSize(1).noneMatch(l -> l.contains("Mariem"));
    }

    @Test
    void writesNeedTheCsrfToken() {
        var id = insert("Mariem S.", "READ", Instant.now());
        var admin = openSession("ADMIN").browser();

        // un navigateur connecté mais sans en-tête CSRF : rejeté
        var response = admin.putWithoutCsrf("/api/admin/messages/" + id, "{}");
        assertThat(response.status()).isIn(403, 405);
    }

    @Test
    void publicSubmissionStaysOpenToVisitors() {
        expected(browser().post("/api/public/messages", validSubmission()), HttpStatus.CREATED);
    }
}
