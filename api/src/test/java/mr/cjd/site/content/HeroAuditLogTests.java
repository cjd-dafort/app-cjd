package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US4-6, SC-006 : chaque enregistrement accepté et chaque publication laissent une trace, sans le texte. */
class HeroAuditLogTests extends HeroIntegrationTest {

    private List<Map<String, Object>> rows(String action) {
        return jdbc.queryForList(
                "select user_id, action, content_type, content_id, label, created_at from audit_log where action = ?"
                        + " order by id",
                action);
    }

    @Test
    void acceptedSaveLeavesEntry() {
        var session = openSession("ADMIN");

        var version = saveAndReadVersion(session.browser(), publishableInput());

        var entries = rows("hero.saved");
        assertThat(entries).hasSize(1);
        assertThat(entries.get(0).get("user_id")).isEqualTo(session.id());
        assertThat(entries.get(0).get("content_type")).isEqualTo("HERO");
        assertThat(entries.get(0).get("created_at")).isNotNull();
        assertThat(version).isGreaterThanOrEqualTo(0);
    }

    @Test
    void saveWithoutChangeAlsoLeavesEntry() {
        var admin = openSession("ADMIN").browser();
        var input = publishableInput();
        var version = saveAndReadVersion(admin, input);

        expected(save(admin, input.version(version)), HttpStatus.OK); // identique : « modifié ou non »

        assertThat(rows("hero.saved")).hasSize(2);
    }

    @Test
    void publicationLeavesEntry() {
        var session = openSession("ADMIN");
        var admin = session.browser();
        var version = saveAndReadVersion(admin, publishableInput());

        expected(publish(admin, version), HttpStatus.OK);

        var entries = rows("hero.published");
        assertThat(entries).hasSize(1);
        assertThat(entries.get(0).get("user_id")).isEqualTo(session.id());
        assertThat(entries.get(0).get("content_type")).isEqualTo("HERO");
    }

    @Test
    void rejectionLeavesNoEntry() {
        var admin = openSession("ADMIN").browser();

        // 422 : champ trop long ; 409 : mauvaise version ; 422 : publication sans les champs français.
        expected(save(admin, frenchInput().version(0).button1("b".repeat(25), "ب")), HttpStatus.UNPROCESSABLE_CONTENT);
        expected(save(admin, frenchInput().version(7)), HttpStatus.CONFLICT);
        var version = saveAndReadVersion(admin, new InputData().title("Un titre seul", null));
        expected(publish(admin, version), HttpStatus.UNPROCESSABLE_CONTENT);

        assertThat(rows("hero.published")).isEmpty();
        assertThat(rows("hero.saved")).hasSize(1); // seul l'enregistrement du titre seul a réussi
    }

    @Test
    void noLabelContainsHeroText() {
        var admin = openSession("ADMIN").browser();
        var version = saveAndReadVersion(admin, publishableInput());
        expected(publish(admin, version), HttpStatus.OK);

        var labels =
                jdbc.queryForList("select label from audit_log where content_type = 'HERO' order by id", String.class);

        assertThat(labels).isNotEmpty();
        for (var label : labels) {
            assertThat(label).doesNotContain("Aidons", "réussir", "Faire un don", "Devenir bénévole", "لنساعد");
        }
    }

    @Test
    void journalCitesChangedFieldsWithoutTexts() {
        var admin = openSession("ADMIN").browser();
        saveAndReadVersion(admin, frenchInput());
        saveAndReadVersion(admin, frenchInput().button1("Donner", "تبرّع الآن"));

        assertThat(journal("hero.saved").getLast())
                .isEqualTo("Version de travail | premier bouton (français) : Faire un don → Donner");
    }
}
