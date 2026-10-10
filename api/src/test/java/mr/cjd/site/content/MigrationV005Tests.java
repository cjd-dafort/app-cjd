package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

/** V005 : la table `findings` s'applique sur base vide, n'a qu'une ligne vide et refuse ce que la spec interdit. */
class MigrationV005Tests extends AuthIntegrationTest {

    @Test
    void singleEmptyRowIsCreatedByMigration() {
        var rows =
                jdbc.queryForList("select id, status, version, title_fr, explanation_ar, draft, key_figures::text kf,"
                        + " exam_results::text er from findings");

        assertThat(rows).hasSize(1);
        var line = rows.get(0);
        assertThat(((Number) line.get("id")).intValue()).isEqualTo(1);
        assertThat(line.get("status")).isEqualTo("DRAFT");
        assertThat(line.get("title_fr")).isNull();
        assertThat(line.get("explanation_ar")).isNull();
        assertThat(line.get("draft")).isNull();
        assertThat(line.get("kf")).isEqualTo("[]");
        assertThat(line.get("er")).isEqualTo("[]");
    }

    @Test
    void secondRowIsRejected() {
        assertThatThrownBy(() -> jdbc.update("insert into findings (id, status) values (2, 'DRAFT')"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void constraintsRejectWhatSpecForbids() {
        assertThatThrownBy(() -> jdbc.update("update findings set title_fr = ? where id = 1", "t".repeat(141)))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update("update findings set key_figures = '[{},{},{}]'::jsonb where id = 1"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update(
                        "update findings set exam_results = (select jsonb_agg('{}'::jsonb) from generate_series(1, 9))"
                                + " where id = 1"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update("update findings set status = 'ARCHIVED' where id = 1"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
