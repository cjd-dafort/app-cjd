package mr.cjd.site.dashboard.infra;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.dashboard.domain.ActivityScope;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * Lecture et purge du journal {@code audit_log} (table commune de {@code common}, alimentée par l'événement
 * {@code ActivityPerformed} de chaque module). SQL direct, requêtes bornées (SC-001).
 */
@Component
public class AuditLogQueries {

    /** Entrée brute : l'auteur est résolu en nom par le service (interface {@code UserNames}). */
    public record Row(UUID userId, String action, String contentType, String label, Instant at) {}

    private final JdbcClient jdbc;

    AuditLogQueries(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Les {@code limit} entrées les plus récentes de la portée. */
    public List<Row> recent(ActivityScope scope, int limit) {
        return jdbc.sql("SELECT user_id, action, content_type, label, created_at FROM audit_log WHERE " + scope.sql()
                        + " ORDER BY created_at DESC, id DESC LIMIT :limit")
                .param("limit", limit)
                .query(AuditLogQueries::row)
                .list();
    }

    /** Une page du journal complet (administrateur) : bornes {@code [from, to[} et auteur facultatifs. */
    public List<Row> page(Instant from, Instant to, UUID userId, int page, int size) {
        return jdbc.sql("SELECT user_id, action, content_type, label, created_at FROM audit_log WHERE " + FILTER
                        + " ORDER BY created_at DESC, id DESC LIMIT :size OFFSET :offset")
                .param("from", from == null ? null : Timestamp.from(from))
                .param("to", to == null ? null : Timestamp.from(to))
                .param("user", userId)
                .param("size", size)
                .param("offset", (long) page * size)
                .query(AuditLogQueries::row)
                .list();
    }

    public long count(Instant from, Instant to, UUID userId) {
        return jdbc.sql("SELECT count(*) FROM audit_log WHERE " + FILTER)
                .param("from", from == null ? null : Timestamp.from(from))
                .param("to", to == null ? null : Timestamp.from(to))
                .param("user", userId)
                .query(Long.class)
                .single();
    }

    /** Auteurs présents dans le journal (filtre de l'écran du journal). */
    public List<UUID> authors() {
        return jdbc.sql("SELECT DISTINCT user_id FROM audit_log WHERE user_id IS NOT NULL")
                .query(UUID.class)
                .list();
    }

    /**
     * Conservation (FR-003) : supprime l'activité non financière antérieure à {@code general} et toute activité
     * antérieure à {@code finance}.
     *
     * @return nombre d'entrées supprimées
     */
    public int purge(Instant general, Instant finance) {
        return jdbc.sql("DELETE FROM audit_log WHERE (created_at < :general AND NOT " + ActivityScope.FINANCE_SQL
                        + ") OR created_at < :finance")
                .param("general", Timestamp.from(general))
                .param("finance", Timestamp.from(finance))
                .update();
    }

    private static final String FILTER = "(CAST(:from AS timestamptz) IS NULL OR created_at >= :from)"
            + " AND (CAST(:to AS timestamptz) IS NULL OR created_at < :to)"
            + " AND (CAST(:user AS uuid) IS NULL OR user_id = :user)";

    private static Row row(java.sql.ResultSet rs, int n) throws java.sql.SQLException {
        return new Row(
                rs.getObject("user_id", UUID.class),
                rs.getString("action"),
                rs.getString("content_type"),
                rs.getString("label"),
                rs.getTimestamp("created_at").toInstant());
    }
}
