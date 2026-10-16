package mr.cjd.site.messages;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

/** V009 : table vide, valeurs et cohérences contrôlées par la base. */
class MigrationV009Tests extends AuthIntegrationTest {

    private static final String SQL = "insert into message (id, name, contact, contact_type, profile, text, language,"
            + " status, received_at, handled_at, copy_status, copy_next_attempt_at, search_text)"
            + " values (?, ?, 'a@b.test', ?, ?, ?, ?, ?, now(), ?, ?, ?, 'x')";

    private void insert(
            String name,
            String type,
            String profile,
            String text,
            String language,
            String status,
            boolean handledAt,
            String copy,
            boolean next) {
        jdbc.update(
                SQL,
                UUID.randomUUID(),
                name,
                type,
                profile,
                text,
                language,
                status,
                handledAt ? new java.sql.Timestamp(System.currentTimeMillis()) : null,
                copy,
                next ? new java.sql.Timestamp(System.currentTimeMillis()) : null);
    }

    @Test
    void tableStartsEmpty() {
        assertThat(jdbc.queryForObject("select count(*) from message", Integer.class))
                .isZero();
    }

    @Test
    void validRowIsAccepted() {
        insert("Mariem", "EMAIL", "DONOR", "Un message assez long", "FR", "NEW", false, "PENDING", true);
        assertThat(jdbc.queryForObject("select count(*) from message", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void lengthsAndEnumerationsAreEnforced() {
        assertThatThrownBy(
                        () -> insert("M", "EMAIL", "DONOR", "Un message assez long", "FR", "NEW", false, "SENT", false))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> insert(
                        "x".repeat(81), "EMAIL", "DONOR", "Un message assez long", "FR", "NEW", false, "SENT", false))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> insert("Mariem", "EMAIL", "DONOR", "court", "FR", "NEW", false, "SENT", false))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(
                        () -> insert("Mariem", "EMAIL", "DONOR", "x".repeat(2001), "FR", "NEW", false, "SENT", false))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() ->
                        insert("Mariem", "FAX", "DONOR", "Un message assez long", "FR", "NEW", false, "SENT", false))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() ->
                        insert("Mariem", "EMAIL", "AUTRE", "Un message assez long", "FR", "NEW", false, "SENT", false))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() ->
                        insert("Mariem", "EMAIL", "DONOR", "Un message assez long", "EN", "NEW", false, "SENT", false))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void statusAndCopyCoherenceAreEnforced() {
        // HANDLED exige handled_at, et inversement
        assertThatThrownBy(() -> insert(
                        "Mariem", "EMAIL", "DONOR", "Un message assez long", "FR", "HANDLED", false, "SENT", false))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() ->
                        insert("Mariem", "EMAIL", "DONOR", "Un message assez long", "FR", "READ", true, "SENT", false))
                .isInstanceOf(DataIntegrityViolationException.class);
        // PENDING exige une heure de prochain essai, et inversement
        assertThatThrownBy(() -> insert(
                        "Mariem", "EMAIL", "DONOR", "Un message assez long", "FR", "NEW", false, "PENDING", false))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() ->
                        insert("Mariem", "EMAIL", "DONOR", "Un message assez long", "FR", "NEW", false, "SENT", true))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
