package mr.cjd.site.team;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

/** V007 : quatre publics fixes et vides, longueurs, statuts et liens contrôlés par la base. */
class MigrationV007Tests extends AuthIntegrationTest {

    @Test
    void fourEmptyFixedAudiencesAreCreatedByMigration() {
        var keys = jdbc.queryForList("select key from audience order by position", String.class);

        assertThat(keys).containsExactly("PUBLIC", "NGO", "COMPANY", "INSTITUTION");
        assertThat(jdbc.queryForObject(
                        "select count(*) from audience where title_fr is not null or text_fr is not null",
                        Integer.class))
                .isZero();
    }

    @Test
    void fifthAudienceIsRejected() {
        assertThatThrownBy(() -> jdbc.update("insert into audience (key, position) values ('OTHER', 3)"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void audienceLengthLimitsAreEnforced() {
        assertThatThrownBy(() -> jdbc.update("update audience set text_fr = ? where key = 'NGO'", "x".repeat(301)))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update("update audience set title_ar = ? where key = 'NGO'", "x".repeat(81)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void memberStatusAndLengthsAreEnforced() {
        var sql = "insert into board_member (id, name, role_fr, status, position, created_at)"
                + " values (?, ?, 'R', ?, 0, now())";

        assertThatThrownBy(() -> jdbc.update(sql, UUID.randomUUID(), "A", "RETIRED"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update(sql, UUID.randomUUID(), "x".repeat(81), "ACTIVE"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update(sql, UUID.randomUUID(), " ", "ACTIVE"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void partnerLinkMustBeHttp() {
        var media = UUID.randomUUID();
        var sql = "insert into partner (id, name, logo_id, link, position, created_at)"
                + " values (?, 'P', ?, ?, 0, now())";

        assertThatThrownBy(() -> jdbc.update(sql, UUID.randomUUID(), media, "javascript:alert(1)"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
