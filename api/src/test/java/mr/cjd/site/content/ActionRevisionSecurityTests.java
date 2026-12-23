package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-008, SC-005 : l'historique et la restauration sont réservés aux éditeurs et administrateurs. */
class ActionRevisionSecurityTests extends ActionIntegrationTest {

    private static final String UNKNOWN = "/00000000-0000-7000-8000-000000000000";

    @Test
    void withoutSessionRoutesRespondWith401() {
        assertThat(browser().get("/api/admin/actions" + UNKNOWN + "/revisions").status())
                .isEqualTo(401);
        assertThat(browser()
                        .post("/api/admin/actions" + UNKNOWN + "/revisions" + UNKNOWN + "/restore", "{\"version\":0}")
                        .status())
                .isEqualTo(401);
    }

    @Test
    void treasurerGets403OnBothRoutes() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, draftInput("Brouillon"));
        var revision =
                UUID.fromString(revisionItems(editor, id).get(0).get("id").asText());
        var treasurer = openSession("TREASURER").browser();

        assertThat(revisions(treasurer, id).status()).isEqualTo(403);
        assertThat(restore(treasurer, id, revision, 0).status()).isEqualTo(403);
        assertThat(kinds(revisionItems(editor, id))).containsExactly("CREATED");
    }

    @Test
    void editorAndAdminReadHistory() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, draftInput("Brouillon"));

        expected(revisions(editor, id), HttpStatus.OK);
        expected(revisions(openSession("ADMIN").browser(), id), HttpStatus.OK);
    }

    @Test
    void restoreWithoutCsrfTokenIsRejected() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, draftInput("Brouillon"));
        var revision = revisionItems(editor, id).get(0).get("id").asText();

        var response = editor.postWithoutCsrf(
                "/api/admin/actions/" + id + "/revisions/" + revision + "/restore", "{\"version\":0}");

        assertThat(response.status()).isEqualTo(403);
    }

    @Test
    void unknownActionRespondsWith404() {
        var editor = openSession("EDITOR").browser();

        assertThat(editor.get("/api/admin/actions" + UNKNOWN + "/revisions").status())
                .isEqualTo(404);
        assertThat(restore(editor, UUID.fromString(UNKNOWN.substring(1)), UUID.randomUUID(), 0)
                        .status())
                .isEqualTo(404);
    }

    @Test
    void revisionOfAnotherActionRespondsWith404() {
        var editor = openSession("EDITOR").browser();
        var one = createId(editor, draftInput("Une"));
        var other = createId(editor, draftInput("Autre"));
        var foreign =
                UUID.fromString(revisionItems(editor, other).get(0).get("id").asText());

        var response = restore(editor, one, foreign, currentVersion(editor, one));

        assertThat(response.status()).isEqualTo(404);
        assertThat(kinds(revisionItems(editor, one))).containsExactly("CREATED");
    }
}
