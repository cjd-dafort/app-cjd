package mr.cjd.site.common;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionTemplate;

class AuditLogListenerTests extends AuthIntegrationTest {

    @Autowired
    private ApplicationEventPublisher events;

    @Autowired
    private TransactionTemplate transaction;

    private ActivityPerformed activity() {
        return new ActivityPerformed(null, "TEST", "USER", "42", "Action de test", Instant.now());
    }

    @Test
    void committedActivityIsRecordedInAuditLog() {
        transaction.executeWithoutResult(status -> events.publishEvent(activity()));
        assertThat(jdbc.queryForObject("select count(*) from audit_log where action = 'TEST'", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void rolledBackTransactionLeavesNoRow() {
        transaction.executeWithoutResult(status -> {
            events.publishEvent(activity());
            status.setRollbackOnly();
        });
        assertThat(jdbc.queryForObject("select count(*) from audit_log", Integer.class))
                .isZero();
    }

    @Test
    void detailAndChangesAreRecorded() {
        transaction.executeWithoutResult(status -> events.publishEvent(activity()
                .withDetail("Transport")
                .withChanges(ActivityChange.collect()
                        .value("nom arabe", null, "النقل")
                        .value("nom", "Transport", "Transport")
                        .masked("photo", "a", "b")
                        .list())));

        assertThat(jdbc.queryForObject("select detail from audit_log", String.class))
                .isEqualTo("Transport");
        assertThat(jdbc.queryForObject("select jsonb_array_length(changes) from audit_log", Integer.class))
                .as("un champ inchangé n'est pas cité")
                .isEqualTo(2);
        assertThat(jdbc.queryForMap("select changes->0->>'from' as f, changes->0->>'to' as t,"
                        + " changes->1->>'masked' as m, changes->1->>'to' as hidden from audit_log"))
                .containsEntry("f", null)
                .containsEntry("t", "النقل")
                .containsEntry("m", "true")
                .containsEntry("hidden", null);
    }

    @Test
    void activityWithoutDetailLeavesNewColumnsNull() {
        transaction.executeWithoutResult(status -> events.publishEvent(activity()));
        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where detail is null and changes is null", Integer.class))
                .isEqualTo(1);
    }
}
