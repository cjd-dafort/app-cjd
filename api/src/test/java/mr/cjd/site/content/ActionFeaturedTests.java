package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 006.3, US3, FR-001, FR-010 : mise à la une directe, une seule par année scolaire. */
class ActionFeaturedTests extends ActionIntegrationTest {

    private boolean workingFeatured(TestHttpClient browser, UUID id) {
        return json(readAdmin(browser, id)).get("working").get("featured").asBoolean();
    }

    @Test
    @DisplayName("US3-1, US3-2 : l'action passe en tête, celle qu'elle remplace redevient normale")
    void featuringReplacesThePreviousOne() {
        var editor = openSession("EDITOR").browser();
        var a = createAndPublish(editor, publishable("A").featured(true));
        var b = createAndPublish(editor, publishable("B"));

        var response = feature(editor, b, currentVersion(editor, b), true);

        expected(response, HttpStatus.OK);
        assertThat(json(response).get("unfeatured").get(0).asText()).isEqualTo("A");
        assertThat(json(response).get("action").get("status").asText()).isEqualTo("PUBLISHED");
        assertThat(publicTitles("fr", 2025)).containsExactly("B", "A");
        assertThat(workingFeatured(editor, a)).isFalse();
        assertThat(auditLogLabels("action.featured"))
                .containsExactly("Action « B » : mise à la une de 2025-2026, à la place de « A »");

        expected(feature(editor, b, currentVersion(editor, b), false), HttpStatus.OK);
        assertThat(publicTitles("fr", 2025)).containsExactly("A", "B");
        assertThat(auditLogLabels("action.unfeatured"))
                .containsExactly("Action « B » : retirée de la une de 2025-2026");
    }

    @Test
    void pendingChangesStayUnpublished() {
        var editor = openSession("EDITOR").browser();
        var input = publishable("Avant");
        var id = createAndPublish(editor, input);
        expected(save(editor, id, input.title("Après", "بعد").version(currentVersion(editor, id))), HttpStatus.OK);

        var response = feature(editor, id, currentVersion(editor, id), true);

        assertThat(json(response).get("action").get("status").asText()).isEqualTo("PUBLISHED_MODIFIED");
        assertThat(publicTitles("fr", 2025)).containsExactly("Avant");
        assertThat(workingFeatured(editor, id)).isTrue();
    }

    @Test
    void draftKeepsTheSettingForItsPublication() {
        var editor = openSession("EDITOR").browser();
        createAndPublish(editor, publishable("A").featured(true));
        var draft = createId(editor, publishable("Brouillon"));

        var response = feature(editor, draft, currentVersion(editor, draft), true);

        expected(response, HttpStatus.OK);
        assertThat(json(response).get("unfeatured")).isEmpty();
        assertThat(publicTitles("fr", 2025)).containsExactly("A");
        expected(publish(editor, draft, currentVersion(editor, draft)), HttpStatus.OK);
        assertThat(publicTitles("fr", 2025)).containsExactly("Brouillon", "A");
    }

    @Test
    void staleVersionIsRefused() {
        var editor = openSession("EDITOR").browser();
        var id = createAndPublish(editor, publishable("A"));

        var response = feature(editor, id, currentVersion(editor, id) - 1, true);

        expected(response, HttpStatus.CONFLICT);
        assertThat(json(response).get("updatedBy").asText()).isNotBlank();
        assertThat(workingFeatured(editor, id)).isFalse();
    }

    @Test
    @DisplayName("Cas limite : déplacée dans une année qui a déjà sa une, l'action perd la sienne")
    void movingToAYearThatHasOneLosesFeatured() {
        var editor = openSession("EDITOR").browser();
        createAndPublish(editor, publishable("Une 2024").schoolYear(2024).featured(true));
        var input = publishable("Une 2025").featured(true);
        var moved = createAndPublish(editor, input);

        expected(save(editor, moved, input.schoolYear(2024).version(currentVersion(editor, moved))), HttpStatus.OK);
        var response = publish(editor, moved, currentVersion(editor, moved));

        expected(response, HttpStatus.OK);
        assertThat(json(response).get("unfeatured")).isEmpty();
        assertThat(publicTitles("fr", 2024)).containsExactly("Une 2024", "Une 2025");
        assertThat(workingFeatured(editor, moved)).isFalse();
    }

    @Test
    void movingToAYearWithoutOneKeepsFeatured() {
        var editor = openSession("EDITOR").browser();
        createAndPublish(editor, publishable("Ordinaire 2024").schoolYear(2024));
        var input = publishable("Une 2025").featured(true);
        var moved = createAndPublish(editor, input);

        expected(save(editor, moved, input.schoolYear(2024).version(currentVersion(editor, moved))), HttpStatus.OK);
        expected(publish(editor, moved, currentVersion(editor, moved)), HttpStatus.OK);

        assertThat(publicTitles("fr", 2024)).containsExactly("Une 2025", "Ordinaire 2024");
    }
}
