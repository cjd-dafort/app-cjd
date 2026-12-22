package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 006.2, US2 : supprimer une action retire ses versions, laisse une trace et garde les photos. */
class ActionDeletionTests extends ActionIntegrationTest {

    private int revisionCount(UUID id) {
        return jdbc.queryForObject("select count(*) from action_revision where action_id = ?", Integer.class, id);
    }

    @Test
    void deleteRemovesRevisionsAndLogs() {
        var admin = openSession("ADMIN").browser();
        var id = createAndPublish(admin, publishable("Journée d'orientation"));
        assertThat(revisionCount(id)).isEqualTo(2);

        expected(admin.call("DELETE", "/api/admin/actions/" + id, ""), HttpStatus.NO_CONTENT);

        assertThat(revisionCount(id)).isZero();
        assertThat(readAdmin(admin, id).status()).isEqualTo(404);
        assertThat(revisions(admin, id).status()).isEqualTo(404);
        assertThat(publicTitles("fr", 2025)).isEmpty();
        assertThat(publicTitles("ar", 2025)).isEmpty();
        assertThat(auditLogLabels("action.deleted")).containsExactly("Action « Journée d'orientation » : supprimée");
    }

    @Test
    void deleteKeepsMedia() {
        var admin = openSession("ADMIN").browser();
        var input = publishable("Journée d'orientation");
        var id = createAndPublish(admin, input);
        var photo = json(readAdmin(admin, id)).get("working").get("photoId").asText();

        expected(admin.call("DELETE", "/api/admin/actions/" + id, ""), HttpStatus.NO_CONTENT);

        assertThat(jdbc.queryForObject("select count(*) from media where id = ?::uuid", Integer.class, photo))
                .isEqualTo(1);
        expected(admin.get("/api/admin/media/" + photo), HttpStatus.OK);
    }

    @Test
    void deletingADraftNeverPublishedWorksToo() {
        var admin = openSession("ADMIN").browser();
        var id = createId(admin, draftInput("Brouillon"));

        expected(admin.call("DELETE", "/api/admin/actions/" + id, ""), HttpStatus.NO_CONTENT);

        assertThat(revisionCount(id)).isZero();
    }

    @Test
    void editorCannotDeleteAndKeepsTheHistory() {
        var editor = openSession("EDITOR").browser();
        var id = createAndPublish(editor, publishable("Journée d'orientation"));

        assertThat(editor.call("DELETE", "/api/admin/actions/" + id, "").status())
                .isEqualTo(403);

        assertThat(revisionCount(id)).isEqualTo(2);
        assertThat(auditLogActions()).doesNotContain("action.deleted");
    }
}
