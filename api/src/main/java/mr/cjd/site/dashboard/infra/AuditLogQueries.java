package mr.cjd.site.dashboard.infra;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.dashboard.domain.ActivityScope;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/**
 * Lecture et purge du journal {@code audit_log} (table commune de {@code common}, alimentée par l'événement
 * {@code ActivityPerformed} de chaque module). SQL direct, requêtes bornées (SC-001).
 */
@Component
public class AuditLogQueries {

    /** Entrée brute : l'auteur est résolu en nom par le service (interface {@code UserNames}). */
    public record Row(
            long id,
            UUID userId,
            String action,
            String contentType,
            String label,
            String detail,
            List<ActivityChange> changes,
            Instant at) {}

    /** Mot cherché, déjà replié, avec les personnes et les actions dont le nom ou la phrase le contiennent. */
    public record Word(String text, List<UUID> authors, List<String> actions, boolean automatic) {}

    /**
     * Filtres prêts pour la requête ; {@code from} incluse, {@code to} exclue. {@code actions} nul : tous les domaines ;
     * {@code excluded} : toutes les actions sauf celles-là (domaine « Autre »).
     */
    public record Criteria(
            Instant from,
            Instant to,
            UUID userId,
            boolean automatic,
            List<String> actions,
            boolean excluded,
            List<Word> words,
            List<String> tabActions,
            Collection<Long> ids) {}

    private static final String SELECT =
            "SELECT id, user_id, action, content_type, label, detail, changes, created_at FROM audit_log WHERE ";
    private static final String NEWEST_FIRST = " ORDER BY created_at DESC, id DESC";
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final JdbcClient jdbc;

    AuditLogQueries(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Les {@code limit} entrées les plus récentes de la portée. */
    public List<Row> recent(ActivityScope scope, int limit) {
        return jdbc.sql(SELECT + scope.sql() + NEWEST_FIRST + " LIMIT :limit")
                .param("limit", limit)
                .query(AuditLogQueries::row)
                .list();
    }

    /** Une page du journal complet (administrateur). */
    public List<Row> page(Criteria criteria, boolean oldestFirst, int page, int size) {
        var where = Where.of(criteria);
        var order = oldestFirst ? " ORDER BY created_at, id" : NEWEST_FIRST;
        return where.bind(jdbc.sql(SELECT + where.sql() + order + " LIMIT :size OFFSET :offset"))
                .param("size", size)
                .param("offset", (long) page * size)
                .query(AuditLogQueries::row)
                .list();
    }

    /** Toutes les activités du filtre (export). */
    public List<Row> all(Criteria criteria) {
        var where = Where.of(criteria);
        return where.bind(jdbc.sql(SELECT + where.sql() + NEWEST_FIRST))
                .query(AuditLogQueries::row)
                .list();
    }

    /** Identifiants du résultat, les plus récents d'abord (« tout sélectionner »). */
    public List<Long> ids(Criteria criteria, int limit) {
        var where = Where.of(criteria);
        return where.bind(jdbc.sql("SELECT id FROM audit_log WHERE " + where.sql() + NEWEST_FIRST + " LIMIT :limit"))
                .param("limit", limit)
                .query(Long.class)
                .list();
    }

    /** Nombre de lignes par code d'action : les onglets s'en déduisent. */
    public Map<String, Long> countByAction(Criteria criteria) {
        var where = Where.of(criteria);
        var counts = new HashMap<String, Long>();
        where.bind(jdbc.sql("SELECT action, count(*) AS n FROM audit_log WHERE " + where.sql() + " GROUP BY action"))
                .query((rs, n) -> counts.put(rs.getString("action"), rs.getLong("n")))
                .list();
        return counts;
    }

    public long count(Criteria criteria) {
        var where = Where.of(criteria);
        return where.bind(jdbc.sql("SELECT count(*) FROM audit_log WHERE " + where.sql()))
                .query(Long.class)
                .single();
    }

    /** Vrai si le journal contient des activités sans personne. */
    public boolean hasAutomatic() {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM audit_log WHERE user_id IS NULL)")
                .query(Boolean.class)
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

    /** Clause construite avec les seuls filtres utiles ; toute valeur passe en paramètre, jamais dans le texte SQL. */
    private record Where(String sql, Map<String, Object> params) {

        static Where of(Criteria c) {
            var sql = new StringBuilder("TRUE");
            var params = new HashMap<String, Object>();
            if (c.from() != null) {
                sql.append(" AND created_at >= :from");
                params.put("from", Timestamp.from(c.from()));
            }
            if (c.to() != null) {
                sql.append(" AND created_at < :to");
                params.put("to", Timestamp.from(c.to()));
            }
            if (c.userId() != null) {
                sql.append(" AND user_id = :user");
                params.put("user", c.userId());
            }
            if (c.automatic()) {
                sql.append(" AND user_id IS NULL");
            }
            if (c.actions() != null) {
                sql.append(c.excluded() ? " AND action NOT IN (:actions)" : " AND action IN (:actions)");
                params.put("actions", c.actions());
            }
            if (c.tabActions() != null) {
                sql.append(" AND action IN (:tab)");
                params.put("tab", c.tabActions());
            }
            if (c.ids() != null) {
                sql.append(c.ids().isEmpty() ? " AND FALSE" : " AND id IN (:ids)");
                params.put("ids", c.ids());
            }
            for (int i = 0; i < c.words().size(); i++) {
                append(sql, params, c.words().get(i), i);
            }
            return new Where(sql.toString(), params);
        }

        private static void append(StringBuilder sql, Map<String, Object> params, Word word, int i) {
            sql.append(" AND (search_text LIKE :word").append(i);
            params.put("word" + i, "%" + word.text().replaceAll("([\\\\%_])", "\\\\$1") + "%");
            if (!word.authors().isEmpty()) {
                sql.append(" OR user_id IN (:authors").append(i).append(')');
                params.put("authors" + i, word.authors());
            }
            if (!word.actions().isEmpty()) {
                sql.append(" OR action IN (:codes").append(i).append(')');
                params.put("codes" + i, word.actions());
            }
            if (word.automatic()) {
                sql.append(" OR user_id IS NULL");
            }
            sql.append(')');
        }

        JdbcClient.StatementSpec bind(JdbcClient.StatementSpec statement) {
            return statement.params(params);
        }
    }

    private static Row row(java.sql.ResultSet rs, int n) throws java.sql.SQLException {
        var changes = rs.getString("changes");
        return new Row(
                rs.getLong("id"),
                rs.getObject("user_id", UUID.class),
                rs.getString("action"),
                rs.getString("content_type"),
                rs.getString("label"),
                rs.getString("detail"),
                changes == null ? List.of() : List.of(JSON.readValue(changes, ActivityChange[].class)),
                rs.getTimestamp("created_at").toInstant());
    }
}
