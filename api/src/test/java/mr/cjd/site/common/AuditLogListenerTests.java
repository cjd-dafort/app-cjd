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
}
