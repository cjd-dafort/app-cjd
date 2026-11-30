package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** Constitution VI : une actualité publiée ne change sur le site qu'au clic sur « Publier ». */
class NewsDraftTests extends NewsIntegrationTest {

    @Test
    void editingPublishedNewsDoesNotChangeTheSiteUntilPublish() {
        var editor = openSession("EDITOR").browser();
        var id = createAndPublish(editor, publishable("Journée"));

        expected(save(editor, id, publishable("Journée modifiée").version(currentVersion(editor, id))), HttpStatus.OK);

        assertThat(status(editor, id)).isEqualTo("PUBLISHED_MODIFIED");
        assertThat(publicTitles("fr")).containsExactly("Journée");
        assertThat(json(readAdmin(editor, id))
                        .get("working")
                        .get("title")
                        .get("fr")
                        .asText())
                .isEqualTo("Journée modifiée");

        expected(publish(editor, id), HttpStatus.OK);

        assertThat(status(editor, id)).isEqualTo("PUBLISHED");
        assertThat(publicTitles("fr")).containsExactly("Journée modifiée");
        expected(publicPage("journee", "fr"), HttpStatus.OK); // slug figé
    }

    @Test
    void discardingRestoresThePublishedVersion() {
        var editor = openSession("EDITOR").browser();
        var id = createAndPublish(editor, publishable("Journée"));
        save(editor, id, publishable("Brouillon raté").version(currentVersion(editor, id)));

        expected(action(editor, id, "discard-draft", currentVersion(editor, id)), HttpStatus.OK);

        assertThat(status(editor, id)).isEqualTo("PUBLISHED");
        assertThat(json(readAdmin(editor, id))
                        .get("working")
                        .get("title")
                        .get("fr")
                        .asText())
                .isEqualTo("Journée");
        assertThat(publicTitles("fr")).containsExactly("Journée");
    }

    @Test
    void savingBackThePublishedContentClearsTheDraft() {
        var editor = openSession("EDITOR").browser();
        var id = createAndPublish(editor, publishable("Journée"));
        save(editor, id, publishable("Autre").version(currentVersion(editor, id)));

        save(editor, id, publishable("Journée").version(currentVersion(editor, id)));

        assertThat(status(editor, id)).isEqualTo("PUBLISHED");
        assertThat(json(readAdmin(editor, id)).get("hasDraft").asBoolean()).isFalse();
    }

    @Test
    void publishWithoutChangesIsRefused() {
        var editor = openSession("EDITOR").browser();
        var id = createAndPublish(editor, publishable("Journée"));
        expected(publish(editor, id), HttpStatus.CONFLICT);
    }
}
