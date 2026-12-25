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

    /** SPEC 011.1, FR-007 : valeurs courtes citées ; textes, photo et résultats sans leur contenu. */
    @Test
    void journalCitesChangedFieldsWithoutTexts() {
        var editor = openSession("EDITOR").browser();
        var input = publishable("Journée").featured(false);
        var id = createId(editor, input);
        save(editor, id, input.title("Journée 2", "يوم").featured(true).version(currentVersion(editor, id)));

        assertThat(journal("action.created")).containsExactly("Journée");
        assertThat(journal("action.saved"))
                .containsExactly(
                        "Journée 2 | titre (français) : Journée → Journée 2 ; titre (arabe) : عنوان Journée → يوم"
                                + " ; mise en avant : non → oui");
    }
}
