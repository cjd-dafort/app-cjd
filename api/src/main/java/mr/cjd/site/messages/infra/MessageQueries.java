package mr.cjd.site.messages.infra;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import mr.cjd.site.common.Language;
import mr.cjd.site.messages.domain.ContactType;
import mr.cjd.site.messages.domain.CopyStatus;
import mr.cjd.site.messages.domain.MessageFilter;
import mr.cjd.site.messages.domain.MessagePage;
import mr.cjd.site.messages.domain.MessageRow;
import mr.cjd.site.messages.domain.MessageStatus;
import mr.cjd.site.messages.domain.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Lectures de la liste, des effectifs et de l'export (SQL direct : aucune entité chargée, R-09). */
@Component
public class MessageQueries {

    /** Plafond de lignes d'un export (volume attendu : quelques dizaines par mois). */
    static final int EXPORT_MAX = 10_000;

    private static final String COLUMNS =
            "id, name, contact, contact_type, profile, text, language, status, received_at, handled_at, copy_status";

    private final JdbcClient jdbc;

    MessageQueries(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** {@code term} déjà replié et échappé par {@code MessageValidation.searchTerm} ; {@code null} = pas de recherche. */
    public MessagePage list(MessageFilter filter, String term, int page, int size) {
        var like = term == null ? null : "%" + term + "%";
        var counts = jdbc.sql("select count(*) as total, count(*) filter (where status = 'NEW') as unread,"
                        + " count(*) filter (where status = 'HANDLED') as handled from message"
                        + " where (cast(:like as text) is null or search_text like cast(:like as text) escape '\\')")
                .param("like", like)
                .query((rs, n) -> new long[] {rs.getLong("total"), rs.getLong("unread"), rs.getLong("handled")})
                .single();
        long failures = jdbc.sql("select count(*) from message where copy_status in ('FAILED', 'SKIPPED')")
                .query(Long.class)
                .single();
        long total = filter == null ? counts[0] : filter == MessageFilter.UNREAD ? counts[1] : counts[2];
        var items = jdbc.sql("select " + COLUMNS + " from message where " + where(filter)
                        + " order by received_at desc, id limit :size offset :offset")
                .param("like", like)
                .param("size", size)
                .param("offset", (long) page * size)
                .query(MessageQueries::row)
                .list();
        return new MessagePage(items, page, size, total, counts[0], counts[1], counts[2], failures);
    }

    /** Les messages du filtre, du plus récent au plus ancien, pour l'export (au plus {@link #EXPORT_MAX}). */
    public List<MessageRow> export(MessageFilter filter, String term) {
        var like = term == null ? null : "%" + term + "%";
        return jdbc.sql("select " + COLUMNS + " from message where " + where(filter)
                        + " order by received_at desc, id limit " + EXPORT_MAX)
                .param("like", like)
                .query(MessageQueries::row)
                .list();
    }

    /** Les derniers messages reçus (tableau de bord, SPEC 011). */
    public List<MessageRow> recent(int limit) {
        return jdbc.sql("select " + COLUMNS + " from message order by received_at desc, id limit :limit")
                .param("limit", limit)
                .query(MessageQueries::row)
                .list();
    }

    private static String where(MessageFilter filter) {
        var status = filter == null ? "true" : filter == MessageFilter.UNREAD ? "status = 'NEW'" : "status = 'HANDLED'";
        return status + " and (cast(:like as text) is null or search_text like cast(:like as text) escape '\\')";
    }

    private static MessageRow row(ResultSet rs, int n) throws SQLException {
        var handled = rs.getTimestamp("handled_at");
        return new MessageRow(
                rs.getObject("id", java.util.UUID.class),
                rs.getString("name"),
                rs.getString("contact"),
                ContactType.valueOf(rs.getString("contact_type")),
                Profile.valueOf(rs.getString("profile")),
                rs.getString("text"),
                Language.valueOf(rs.getString("language")),
                MessageStatus.valueOf(rs.getString("status")),
                rs.getTimestamp("received_at").toInstant(),
                handled == null ? null : handled.toInstant(),
                CopyStatus.valueOf(rs.getString("copy_status")));
    }
}
