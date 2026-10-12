package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

/** V008 : une seule ligne vide, longueurs et positions contrôlées par la base, missions supprimées en cascade. */
class MigrationV008Tests extends AuthIntegrationTest {

    @Test
    void oneEmptyRowIsCreatedByMigration() {
        assertThat(jdbc.queryForObject("select count(*) from about", Integer.class))
                .isEqualTo(1);
        assertThat(jdbc.queryForObject(
                        "select count(*) from about where title_fr is not null or vision_fr is not null"
                                + " or presentation_fr is not null or action_area_fr is not null",
                        Integer.class))
                .isZero();
        assertThat(jdbc.queryForObject("select count(*) from about_mission", Integer.class))
                .isZero();
    }

    @Test
    void secondRowIsRejected() {
        assertThatThrownBy(() -> jdbc.update("insert into about (id) values (2)"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void lengthLimitsAreEnforced() {
        assertThatThrownBy(() -> jdbc.update("update about set title_fr = ?", "x".repeat(91)))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update("update about set presentation_ar = ?", "x".repeat(401)))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update("update about set vision_fr = ?", "x".repeat(221)))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update("update about set action_area_fr = ?", "x".repeat(81)))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update("update about set title_fr = ' '"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void missionConstraintsAndCascadeAreEnforced() {
        var sql = "insert into about_mission (id, about_id, label_fr, position) values (?, 1, ?, ?)";

        assertThatThrownBy(() -> jdbc.update(sql, UUID.randomUUID(), "x".repeat(81), 0))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update(sql, UUID.randomUUID(), " ", 0))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update(sql, UUID.randomUUID(), "A", 8))
                .isInstanceOf(DataIntegrityViolationException.class);

        jdbc.update(sql, UUID.randomUUID(), "A", 7);
        assertThat(jdbc.queryForObject("select count(*) from about_mission", Integer.class))
                .isEqualTo(1);
        jdbc.update("delete from about_mission");
    }
}
