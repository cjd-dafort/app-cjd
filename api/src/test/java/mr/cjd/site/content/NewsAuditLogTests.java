package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.Test;

/** Constitution VI : chaque opération sur une actualité est tracée (qui, quoi, quand). */
class NewsAuditLogTests extends NewsIntegrationTest {

    @Test
    void everyOperationIsLogged() {
        var editor = openSession("EDITOR").browser();
        var id = createAndPublish(editor, publishable("Journée"));
        save(editor, id, publishable("Journée 2").version(currentVersion(editor, id)));
        action(editor, id, "discard-draft", currentVersion(editor, id));
        action(editor, id, "unpublish", currentVersion(editor, id));
        schedule(editor, id, Instant.now().plus(1, ChronoUnit.DAYS).toString());
        action(editor, id, "unschedule", currentVersion(editor, id));
        editor.call("DELETE", "/api/admin/news/" + id, "");

        assertThat(auditLogActions())
                .filteredOn(a -> a.startsWith("news."))
                .containsExactly(
                        "news.created",
                        "news.published",
                        "news.saved",
                        "news.draft-discarded",
                        "news.unpublished",
                        "news.scheduled",
                        "news.unscheduled",
                        "news.deleted");
        assertThat(auditLogLabels("news.published")).containsExactly("Actualité « Journée » : publiée");
    }

    @Test
    void journalCitesChangedFieldsWithoutTexts() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, publishable("Journée"));
        save(
                editor,
                id,
                publishable("Journée")
                        .displayDate("2026-08-25")
                        .text("body", "Texte secret", "نص.")
                        .version(currentVersion(editor, id)));

        assertThat(journal("news.saved"))
                .containsExactly("Journée | date affichée : 24 août 2026 → 25 août 2026 ; texte (français) modifié");
    }
}
