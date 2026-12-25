package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US4-6, FR-020, SC-007 : chaque enregistrement accepté et chaque publication laissent une trace, sans le contenu. */
class FindingsAuditLogTests extends FindingsIntegrationTest {

    private List<Map<String, Object>> rows(String action) {
        return jdbc.queryForList(
                "select user_id, content_type, content_id, label from audit_log where action = ? order by id", action);
    }

    @Test
    void saveAndPublishLeaveEntries() {
        var session = openSession("ADMIN");

        expected(saveAndPublish(session.browser(), publishableInput()), HttpStatus.OK);

        var saved = rows("findings.saved");
        var published = rows("findings.published");
        assertThat(saved).hasSize(1);
        assertThat(published).hasSize(1);
        assertThat(saved.get(0).get("user_id")).isEqualTo(session.id());
        assertThat(saved.get(0).get("content_type")).isEqualTo("FINDINGS");
        assertThat(saved.get(0).get("content_id")).isEqualTo("1");
        assertThat(published.get(0).get("label")).isEqualTo("Constat et résultats : publiés");
    }

    @Test
    void rejectionsLeaveNoEntry() {
        var admin = openSession("ADMIN").browser();

        expected(
                save(admin, publishableInput().version(0).examResult(5, 2, "x", "y")),
                HttpStatus.UNPROCESSABLE_CONTENT);
        expected(save(admin, publishableInput().version(9)), HttpStatus.CONFLICT);

        assertThat(rows("findings.saved")).isEmpty();
    }

    @Test
    void labelsNeverContainContent() {
        var admin = openSession("ADMIN").browser();
        expected(saveAndPublish(admin, publishableInput()), HttpStatus.OK);

        var labels = jdbc.queryForList("select label from audit_log where content_type = 'FINDINGS'", String.class);

        assertThat(labels).isNotEmpty().allSatisfy(label -> assertThat(label).doesNotContain("brevet", "14 %", "باك"));
    }

    @Test
    void journalCitesChangedFieldsWithoutTexts() {
        var admin = openSession("ADMIN").browser();
        saveAndReadVersion(admin, publishableInput());
        saveAndReadVersion(admin, publishableInput().explanation("Texte secret", "وكان ردّنا دروس دعم"));

        assertThat(journal("findings.saved").getLast())
                .isEqualTo("Version de travail | explication (français) modifié");
    }
}
