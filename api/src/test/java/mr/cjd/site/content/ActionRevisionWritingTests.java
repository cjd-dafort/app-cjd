package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-001, SC-002 : chaque création, enregistrement modifiant le contenu et publication laisse une version. */
class ActionRevisionWritingTests extends ActionIntegrationTest {

    @Test
    void createWritesCreatedRevision() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, draftInput("Brouillon"));

        var items = revisionItems(editor, id);

        assertThat(kinds(items)).containsExactly("CREATED");
        assertThat(items.get(0).get("changes")).isEmpty();
    }

    @Test
    void saveWithChangeWritesSavedRevision() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, draftInput("Brouillon"));

        expected(save(editor, id, draftInput("Brouillon 2").version(currentVersion(editor, id))), HttpStatus.OK);

        assertThat(kinds(revisionItems(editor, id))).containsExactly("SAVED", "CREATED");
    }

    @Test
    void changingOnlyFeaturedAlsoWritesRevision() {
        var editor = openSession("EDITOR").browser();
        var input = publishable("Mise en avant");
        var id = createAndPublish(editor, input);

        expected(save(editor, id, input.featured(true).version(currentVersion(editor, id))), HttpStatus.OK);

        var items = revisionItems(editor, id);
        assertThat(kinds(items)).containsExactly("SAVED", "PUBLISHED", "CREATED");
        assertThat(items.get(0).get("changes").get(0).get("field").asText()).isEqualTo("featured");
    }

    @Test
    void saveWithoutChangeWritesNothing() {
        var editor = openSession("EDITOR").browser();
        var input = draftInput("Identique");
        var id = createId(editor, input);

        expected(save(editor, id, input.version(currentVersion(editor, id))), HttpStatus.OK);

        assertThat(kinds(revisionItems(editor, id))).containsExactly("CREATED");
    }

    @Test
    void publishWritesPublishedRevisionWithPublishedContent() {
        var editor = openSession("EDITOR").browser();
        var id = createAndPublish(editor, publishable("Journée"));

        var items = revisionItems(editor, id);

        assertThat(kinds(items)).containsExactly("PUBLISHED", "CREATED");
    }

    @Test
    void unpublishAndReorderWriteNothing() {
        var editor = openSession("EDITOR").browser();
        var id = createAndPublish(editor, publishable("Journée"));
        var before = revisionItems(editor, id).size();

        expected(unpublish(editor, id, currentVersion(editor, id)), HttpStatus.OK);
        expected(
                editor.put("/api/admin/actions/order", "{\"schoolYear\":2025,\"ids\":[\"" + id + "\"]}"),
                HttpStatus.NO_CONTENT);

        assertThat(revisionItems(editor, id)).hasSize(before);
    }

    @Test
    void invalidSaveWritesNoRevision() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, draftInput("Brouillon"));
        var tooLong = "x".repeat(141);

        var response = save(editor, id, draftInput(tooLong).version(currentVersion(editor, id)));

        assertThat(response.status()).isEqualTo(422);
        assertThat(kinds(revisionItems(editor, id))).containsExactly("CREATED");
    }
}
