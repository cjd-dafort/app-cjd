package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

/** V004 : la table `accroche` s'applique sur base vide, n'a qu'une ligne et refuse ce que la spec interdit. */
class MigrationV004Tests extends AuthIntegrationTest {

    private void define(String column, String value) {
        jdbc.update("update hero set " + column + " = ? where id = 1", value);
    }

    @Test
    void singleEmptyRowIsCreatedByMigration() {
        var rows = jdbc.queryForList("select * from hero");

        assertThat(rows).hasSize(1);
        var line = rows.get(0);
        assertThat(((Number) line.get("id")).intValue()).isEqualTo(1);
        assertThat(line.get("status")).isEqualTo("DRAFT");
        assertThat(line.get("version")).isEqualTo(0);
        for (var column : new String[] {
            "title_fr", "title_ar", "highlighted_word_fr", "highlighted_word_ar", "intro_fr", "intro_ar", "button1_fr",
            "button1_ar", "button2_fr", "button2_ar", "photo_id", "draft", "published_at", "updated_at"
        }) {
            assertThat(line.get(column)).as(column).isNull();
        }
    }

    @Test
    void secondRowIsRejected() {
        assertThatThrownBy(() -> jdbc.update("insert into hero (id, status) values (2, 'DRAFT')"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void lengthLimitsAreEnforcedByDatabase() {
        define("title_fr", "t".repeat(90));
        define("intro_ar", "ا".repeat(220));
        define("button1_fr", "b".repeat(24));

        assertThatThrownBy(() -> define("title_fr", "t".repeat(91)))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> define("highlighted_word_ar", "م".repeat(91)))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> define("intro_fr", "i".repeat(221)))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> define("button1_fr", "b".repeat(25)))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> define("button2_ar", "ب".repeat(25)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void blankTextIsRejected() {
        assertThatThrownBy(() -> define("title_fr", "   ")).isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> define("intro_ar", "")).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void unknownStatusIsRejected() {
        assertThatThrownBy(() -> jdbc.update("update hero set status = 'PROGRAMME' where id = 1"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
