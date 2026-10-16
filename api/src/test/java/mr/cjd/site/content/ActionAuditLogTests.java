package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** FR-018, SC-007 : chaque opération sur une action laisse une trace dans le journal. */
class ActionAuditLogTests extends ActionIntegrationTest {

    @Test
    void createSavePublishUnpublishAreLogged() {
        var editor = openSession("EDITOR").browser();
        var input = publishable("Journée");
        var id = createAndPublish(editor, input);
        save(editor, id, input.title("Journée 2", "يوم").version(currentVersion(editor, id)));
        unpublish(editor, id, currentVersion(editor, id));

        assertThat(auditLogActions())
                .filteredOn(a -> a.startsWith("action."))
                .containsExactly("action.created", "action.published", "action.saved", "action.unpublished");
        assertThat(auditLogLabels("action.published")).containsExactly("Action « Journée » : publiée");
    }
}
