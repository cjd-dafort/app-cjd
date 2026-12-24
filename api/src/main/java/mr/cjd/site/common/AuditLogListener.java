package mr.cjd.site.common;

import java.sql.Timestamp;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import tools.jackson.databind.json.JsonMapper;

/** Enregistre {@link ActivityPerformed} dans la table {@code auditLog}, dans la transaction de l'émetteur. */
@Component
class AuditLogListener {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final JdbcClient jdbc;

    AuditLogListener(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @TransactionalEventListener(phase = TransactionPhase.BEFORE_COMMIT)
    void save(ActivityPerformed activity) {
        jdbc.sql("insert into audit_log (user_id, action, content_type, content_id, label, detail,"
                        + " changes, created_at)"
                        + " values (cast(:actor as uuid), :action, :type, :contentId, :label, :detail,"
                        + " cast(:changes as jsonb), :when)")
                .param("actor", activity.actor())
                .param("action", activity.action())
                .param("type", activity.typeContent())
                .param("contentId", activity.contentId())
                .param("label", activity.label())
                .param("detail", activity.detail())
                .param("changes", activity.changes().isEmpty() ? null : JSON.writeValueAsString(activity.changes()))
                .param("when", Timestamp.from(activity.when()))
                .update();
    }
}
