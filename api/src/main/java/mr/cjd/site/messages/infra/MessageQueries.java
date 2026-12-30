package mr.cjd.site.messages.infra;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.text.Collator;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import mr.cjd.site.common.Language;
import mr.cjd.site.messages.domain.ContactType;
import mr.cjd.site.messages.domain.CopyStatus;
import mr.cjd.site.messages.domain.MessageFilter;
import mr.cjd.site.messages.domain.MessagePage;
import mr.cjd.site.messages.domain.MessageRow;
import mr.cjd.site.messages.domain.MessageSearch;
import mr.cjd.site.messages.domain.MessageStatus;
import mr.cjd.site.messages.domain.MessageValidation;
import mr.cjd.site.messages.domain.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.core.simple.JdbcClient.StatementSpec;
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

    public MessagePage list(MessageSearch search, int page, int size) {
        var counts = bind(
                        "select count(*) as total, count(*) filter (where status = 'NEW') as unread,"
                                + " count(*) filter (where status = 'READ') as to_handle,"
                                + " count(*) filter (where status = 'HANDLED') as handled from message where "
                                + matching(search),
                        search)
                .query((rs, n) -> new long[] {
                    rs.getLong("total"), rs.getLong("unread"), rs.getLong("to_handle"), rs.getLong("handled")
                })
                .single();
        long failures = jdbc.sql("select count(*) from message where copy_status in ('FAILED', 'SKIPPED')"
                        + " and deleted_at is null")
                .query(Long.class)
                .single();
        long total =
                search.status() == null ? counts[0] : counts[search.status().ordinal() + 1];
        var items = bind(
                        "select " + COLUMNS + " from message where " + matching(search) + tab(search.status())
                                + order(search) + " limit :size offset :offset",
                        search)
                .param("size", size)
                .param("offset", (long) page * size)
                .query(MessageQueries::row)
                .list();
        return new MessagePage(items, page, size, total, counts[0], counts[1], counts[2], counts[3], failures);
    }

    /** Identifiants de tout le résultat, dans l'ordre de la liste (au plus {@link #EXPORT_MAX}). */
    public List<UUID> ids(MessageSearch search) {
        return bind(
                        "select id from message where " + matching(search) + tab(search.status()) + order(search)
                                + " limit " + EXPORT_MAX,
                        search)
                .query(UUID.class)
                .list();
    }

    /** Les messages du filtre, dans l'ordre demandé, pour l'export CSV (au plus {@link #EXPORT_MAX}). */
    public List<MessageRow> export(MessageSearch search) {
        return bind(
                        "select " + COLUMNS + " from message where " + matching(search) + tab(search.status())
                                + order(search) + " limit " + EXPORT_MAX,
                        search)
                .query(MessageQueries::row)
                .list();
    }

    /** Les messages désignés, dans l'ordre donné ; les supprimés et les inconnus sont omis. */
    public List<MessageRow> byIds(List<UUID> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        var rows = jdbc
                .sql("select " + COLUMNS + " from message where id in (:ids) and deleted_at is null")
                .param("ids", ids)
                .query(MessageQueries::row)
                .list()
                .stream()
                .collect(Collectors.toMap(MessageRow::id, Function.identity()));
        return ids.stream().distinct().map(rows::get).filter(Objects::nonNull).toList();
    }

    /** Les derniers messages reçus (tableau de bord, SPEC 011). */
    public List<MessageRow> recent(int limit) {
        return jdbc.sql("select " + COLUMNS
                        + " from message where deleted_at is null order by received_at desc, id limit :limit")
                .param("limit", limit)
                .query(MessageQueries::row)
                .list();
    }

    private StatementSpec bind(String sql, MessageSearch search) {
        var term = search.term();
        var statement = jdbc.sql(sql)
                .param("like", term == null ? null : "%" + MessageValidation.searchTerm(term) + "%")
                .param(
                        "profile",
                        search.profile() == null ? null : search.profile().name())
                .param(
                        "language",
                        search.language() == null ? null : search.language().name());
        var named = profilesNamed(term);
        return named.isEmpty() ? statement : statement.param("named", named);
    }

    /** Recherche (nom, texte, libellé du profil), profil et langue ; l'onglet est ajouté par {@link #tab}. */
    private static String matching(MessageSearch search) {
        var byProfile = profilesNamed(search.term()).isEmpty() ? "" : " or profile in (:named)";
        return "deleted_at is null"
                + " and (cast(:like as text) is null or search_text like cast(:like as text) escape '\\'"
                + byProfile + ")"
                + " and (cast(:profile as text) is null or profile = cast(:profile as text))"
                + " and (cast(:language as text) is null or language = cast(:language as text))";
    }

    private static List<String> profilesNamed(String term) {
        if (term == null) {
            return List.of();
        }
        var wanted = MessageValidation.fold(term);
        return Arrays.stream(Profile.values())
                .filter(p -> MessageValidation.fold(p.label()).contains(wanted))
                .map(Profile::name)
                .toList();
    }

    private static String tab(MessageFilter filter) {
        return switch (filter) {
            case null -> "";
            case UNREAD -> " and status = 'NEW'";
            case TO_HANDLE -> " and status = 'READ'";
            case HANDLED -> " and status = 'HANDLED'";
        };
    }

    /** Colonnes de tri fermées (aucun texte saisi) ; les égalités se départagent par date puis identifiant. */
    private static String order(MessageSearch search) {
        var way = search.ascending() ? " asc" : " desc";
        var column = switch (search.sort()) {
            case RECEIVED -> "received_at" + way;
            case NAME -> "search_text" + way + ", received_at desc";
            case PROFILE -> profileOrder() + way + ", received_at desc";
            case STATUS -> "case status when 'NEW' then 0 when 'READ' then 1 else 2 end" + way + ", received_at desc";
        };
        return " order by " + column + ", id";
    }

    /** L'ordre alphabétique des libellés affichés, pas celui des codes. */
    private static String profileOrder() {
        var french = Collator.getInstance(Locale.FRENCH);
        var sorted = Arrays.stream(Profile.values())
                .sorted((a, b) -> french.compare(a.label(), b.label()))
                .toList();
        var sql = new StringBuilder("case profile");
        for (int rank = 0; rank < sorted.size(); rank++) {
            sql.append(" when '")
                    .append(sorted.get(rank).name())
                    .append("' then ")
                    .append(rank);
        }
        return sql.append(" end").toString();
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
