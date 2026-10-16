package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

/** V006 : tables vides, et la base refuse ce que la spec interdit (SC-002, admis ≤ total, mise en avant unique). */
class MigrationV006Tests extends AuthIntegrationTest {

    private UUID insertDraft() {
        var id = UUID.randomUUID();
        jdbc.update(
                "insert into action (id, draft_school_year, status, created_at) values (?, 2025, 'DRAFT', now())", id);
        return id;
    }

    @Test
    void migrationInsertsNothing() {
        assertThat(jdbc.queryForObject("select count(*) from action", Integer.class))
                .isZero();
        assertThat(jdbc.queryForObject("select count(*) from action_result", Integer.class))
                .isZero();
    }

    @Test
    void publishedActionWithoutArabicTitleIsRejected() {
        var id = insertDraft();
        assertThatThrownBy(() -> jdbc.update(
                        "update action set status = 'PUBLISHED', title_fr = 'T', action_date = '2026-07-04',"
                                + " school_year = 2025 where id = ?",
                        id))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void admittedAboveTotalIsRejected() {
        var id = insertDraft();
        assertThatThrownBy(() -> jdbc.update(
                        "insert into action_result (action_id, position, admitted, total) values (?, 0, 35, 34)", id))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update(
                        "insert into action_result (action_id, position, admitted, total) values (?, 4, 1, 2)", id))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void draftCannotBeFeatured() {
        var id = insertDraft();
        assertThatThrownBy(() -> jdbc.update("update action set featured = true where id = ?", id))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
