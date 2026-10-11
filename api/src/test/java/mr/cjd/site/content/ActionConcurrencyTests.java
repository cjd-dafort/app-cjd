package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-006, SC-006 : la seconde personne à enregistrer est refusée, avec l'auteur et l'heure de la première. */
class ActionConcurrencyTests extends ActionIntegrationTest {

    @Test
    void secondSaveOnStaleVersionIsRefusedWithAuthor() {
        var first = openSession("EDITOR");
        var second = openSession("ADMIN").browser();
        var id = createId(first.browser(), draftInput("Version 1"));
        var version = currentVersion(first.browser(), id);

        expected(save(first.browser(), id, draftInput("Version 2").version(version)), HttpStatus.OK);
        var response = save(second, id, draftInput("Version 3").version(version));

        expected(response, HttpStatus.CONFLICT);
        assertThat(json(response).get("updatedBy").asText()).isNotBlank();
        assertThat(json(response).get("updatedAt").asText()).isNotBlank();
        assertThat(json(readAdmin(second, id))
                        .get("working")
                        .get("title")
                        .get("fr")
                        .asText())
                .isEqualTo("Version 2");
    }

    @Test
    void publishingStaleVersionIsRefused() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, publishable("A"));

        expected(publish(editor, id, 99), HttpStatus.CONFLICT);
    }
}
