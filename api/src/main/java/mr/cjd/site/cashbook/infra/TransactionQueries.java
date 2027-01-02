package mr.cjd.site.cashbook.infra;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import mr.cjd.site.cashbook.domain.TransactionSort;
import mr.cjd.site.cashbook.domain.TransactionStatus;
import mr.cjd.site.cashbook.domain.TransactionTab;
import mr.cjd.site.cashbook.domain.TransactionType;
import mr.cjd.site.common.SearchFold;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Lectures de la caisse en SQL : soldes calculés (research R-03), journal filtré, doublons, historique. */
@Component
public class TransactionQueries {

    /**
     * Effet signé d'une opération sur son compte principal ({@code account_id}) : recette +, dépense et transfert −, inversé
     * pour une contre-passation. Seules les opérations validées ou annulées comptent (une annulée est neutralisée par sa
     * contre-passation, elle-même validée).
     */
    private static final String SOURCE_EFFECT = "(CASE WHEN t.type = 'INCOME' THEN t.amount ELSE -t.amount END)"
            + " * (CASE WHEN t.reversal_of_id IS NULL THEN 1 ELSE -1 END)";

    private static final String TARGET_EFFECT = "t.amount * (CASE WHEN t.reversal_of_id IS NULL THEN 1 ELSE -1 END)";

    private static final String COUNTED = "t.status IN ('VALIDATED', 'CANCELLED')";

    /** Versement repris dont la date reste provisoire (SPEC 038, FR-022). */
    static final String DATE_PENDING = "(t.date_pending AND t.status = 'VALIDATED')";

    /** Effets signés de chaque opération qui compte, une ligne par compte touché : {@code account_id, day, effect}. */
    static final String EFFECTS = "SELECT t.account_id, t.transaction_date AS day, " + SOURCE_EFFECT + " AS effect"
            + " FROM cash_transaction t WHERE " + COUNTED
            + " UNION ALL SELECT t.target_account_id, t.transaction_date, " + TARGET_EFFECT
            + " FROM cash_transaction t WHERE t.target_account_id IS NOT NULL AND " + COUNTED;

    private final JdbcClient jdbc;

    TransactionQueries(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Solde de chaque compte : solde d'ouverture + effets des opérations qui comptent. */
    public Map<UUID, Long> balances() {
        var result = new HashMap<UUID, Long>();
        jdbc.sql("SELECT a.id, a.opening_balance"
                        + " + COALESCE((SELECT sum(" + SOURCE_EFFECT + ") FROM cash_transaction t"
                        + "   WHERE t.account_id = a.id AND " + COUNTED + "), 0)"
                        + " + COALESCE((SELECT sum(" + TARGET_EFFECT + ") FROM cash_transaction t"
                        + "   WHERE t.target_account_id = a.id AND " + COUNTED + "), 0) AS balance"
                        + " FROM cash_account a")
                .query((rs, n) -> result.put(rs.getObject("id", UUID.class), rs.getLong("balance")))
                .list();
        return result;
    }

    public long balance(UUID accountId) {
        return balances().getOrDefault(accountId, 0L);
    }

    public record Pending(int count, long amount) {}

    public Pending pending() {
        return jdbc.sql("SELECT count(*) AS n, COALESCE(sum(amount), 0) AS total FROM cash_transaction"
                        + " WHERE status = 'PENDING'")
                .query((rs, n) -> new Pending(rs.getInt("n"), rs.getLong("total")))
                .single();
    }

    /** Auteurs des opérations en attente, dans l'ordre de leur première saisie. */
    public List<UUID> pendingAuthors() {
        return jdbc.sql("SELECT created_by FROM cash_transaction WHERE status = 'PENDING' AND created_by IS NOT NULL"
                        + " GROUP BY created_by ORDER BY min(created_at), created_by")
                .query(UUID.class)
                .list();
    }

    /** Opérations d'un mois, hors rejetées (tableau de bord, SPEC 030). */
    public int countInMonth(YearMonth month) {
        return jdbc.sql("SELECT count(*) FROM cash_transaction WHERE status <> 'REJECTED'"
                        + " AND transaction_date BETWEEN :first AND :last")
                .param("first", month.atDay(1))
                .param("last", month.atEndOfMonth())
                .query(Integer.class)
                .single();
    }

    /** Nombre d'opérations rejetées, à corriger ou annuler (tableau de bord, SPEC 011). */
    public int rejectedCount() {
        // « À corriger » : seules les dépenses encore modifiables (moins de 7 jours, SPEC 013.1 ; ni écart de caisse ni
        // mois clôturé, SPEC 013.3).
        return jdbc.sql("SELECT count(*) FROM cash_transaction WHERE status = 'REJECTED' AND NOT count_gap"
                        + " AND transaction_date >= COALESCE("
                        + "   (SELECT max(month) + interval '1 month' FROM cash_month_closing), transaction_date)"
                        + " AND created_at > now() - interval '7 days'")
                .query(Integer.class)
                .single();
    }

    /** Une opération non annulée identique (type, date, montant, comptes, libellé sans casse ni espaces), hors elle-même. */
    public boolean duplicateExists(
            TransactionType type,
            LocalDate date,
            long amount,
            UUID accountId,
            UUID targetAccountId,
            String label,
            UUID except) {
        return jdbc.sql("SELECT count(*) FROM cash_transaction WHERE type = :type AND transaction_date = :date"
                                + " AND amount = :amount AND account_id = :account"
                                + " AND target_account_id IS NOT DISTINCT FROM :target"
                                + " AND lower(btrim(label)) = lower(btrim(:label)) AND status <> 'CANCELLED'"
                                + " AND reversal_of_id IS NULL AND (CAST(:except AS uuid) IS NULL OR id <> :except)")
                        .param("type", type.name())
                        .param("date", date)
                        .param("amount", amount)
                        .param("account", accountId)
                        .param("target", targetAccountId, java.sql.Types.OTHER)
                        .param("label", label)
                        .param("except", except, java.sql.Types.OTHER)
                        .query(Integer.class)
                        .single()
                > 0;
    }

    /**
     * Filtres du journal (FR-010) ; chaque critère nul est ignoré. {@code ids} non nul : seulement les lignes de cette
     * sélection qui répondent aussi aux autres filtres (SPEC 011.2, R-06).
     */
    public record Filter(
            LocalDate from,
            LocalDate to,
            UUID accountId,
            UUID categoryId,
            TransactionType type,
            TransactionStatus status,
            String q,
            TransactionTab tab,
            Set<UUID> ids,
            Boolean decided,
            Boolean datePending) {

        public Filter(
                LocalDate from,
                LocalDate to,
                UUID accountId,
                UUID categoryId,
                TransactionType type,
                TransactionStatus status) {
            this(from, to, accountId, categoryId, type, status, null, null, null, null, null);
        }

        /** Mêmes filtres, tous onglets : sert aux nombres des onglets et aux totaux. */
        Filter withoutTab() {
            return new Filter(from, to, accountId, categoryId, type, status, q, null, ids, decided, datePending);
        }
    }

    /** Une ligne du journal. */
    public record Row(
            UUID id,
            TransactionType type,
            LocalDate date,
            long amount,
            String label,
            String payee,
            String categoryName,
            UUID accountId,
            String accountName,
            String targetAccountName,
            TransactionStatus status,
            UUID reversalOfId,
            UUID receiptId,
            UUID createdBy,
            Instant createdAt,
            UUID decidedBy,
            String rejectReason,
            String cancelReason,
            boolean datePending) {

        public boolean hasReceipt() {
            return receiptId != null;
        }

        public boolean reversal() {
            return reversalOfId != null;
        }

        /** Effet sur le compte principal ; un transfert est affiché en positif (« ↔ »). */
        public long signedAmount() {
            long sign = type == TransactionType.EXPENSE ? -1 : 1;
            return reversal() ? -sign * amount : sign * amount;
        }
    }

    public record Page(
            List<Row> items,
            int page,
            int total,
            long incomeTotal,
            long expenseTotal,
            long monthIncome,
            long monthExpense,
            Map<TransactionTab, Integer> tabs) {}

    /** Une page de la liste ; une page trop grande est ramenée à la dernière (SPEC 011.2, R-05). */
    public Page journal(Filter filter, TransactionSort sort, int page, int size, YearMonth month) {
        var allTabs = Where.of(filter.withoutTab());
        var tabs = allTabs.bind(jdbc.sql("SELECT count(*) AS n_all,"
                        + " count(*) FILTER (WHERE " + tab(TransactionTab.PENDING) + ") AS n_pending,"
                        + " count(*) FILTER (WHERE " + tab(TransactionTab.INCOME) + ") AS n_income,"
                        + " count(*) FILTER (WHERE " + tab(TransactionTab.EXPENSE) + ") AS n_expense,"
                        + " count(*) FILTER (WHERE " + tab(TransactionTab.TRANSFER) + ") AS n_transfer"
                        + " FROM cash_transaction t" + allTabs.sql()))
                .query((rs, n) -> {
                    var counts = new EnumMap<TransactionTab, Integer>(TransactionTab.class);
                    for (var tab : TransactionTab.values()) {
                        counts.put(tab, rs.getInt("n_" + tab.name().toLowerCase(Locale.ROOT)));
                    }
                    return counts;
                })
                .single();
        int total = tabs.get(filter.tab() == null ? TransactionTab.ALL : filter.tab());
        // Totaux des filtres : opérations validées et non annulées, hors contre-passations (ADR-0007).
        var sums = allTabs.bind(
                        jdbc.sql("SELECT COALESCE(sum(CASE WHEN t.type = 'INCOME' THEN t.amount END), 0) AS income,"
                                + " COALESCE(sum(CASE WHEN t.type = 'EXPENSE' THEN t.amount END), 0) AS expense,"
                                + " COALESCE(sum(CASE WHEN t.type = 'INCOME' AND t.transaction_date BETWEEN :monthStart AND :monthEnd"
                                + " THEN t.amount END), 0) AS month_income,"
                                + " COALESCE(sum(CASE WHEN t.type = 'EXPENSE' AND t.transaction_date BETWEEN :monthStart AND :monthEnd"
                                + " THEN t.amount END), 0) AS month_expense"
                                + " FROM cash_transaction t" + allTabs.sql()
                                + " AND t.status = 'VALIDATED' AND t.reversal_of_id IS NULL"))
                .param("monthStart", month.atDay(1))
                .param("monthEnd", month.atEndOfMonth())
                .query((rs, n) -> new long[] {
                    rs.getLong("income"), rs.getLong("expense"), rs.getLong("month_income"), rs.getLong("month_expense")
                })
                .single();
        int shown = Math.min(page, Math.max(0, (total - 1) / size));
        var where = Where.of(filter);
        var items = where.bind(jdbc.sql(SELECT + where.sql() + order(sort) + " LIMIT :limit OFFSET :offset"))
                .param("limit", size)
                .param("offset", (long) shown * size)
                .query(TransactionQueries::row)
                .list();
        return new Page(items, shown, total, sums[0], sums[1], sums[2], sums[3], tabs);
    }

    /** Toutes les lignes filtrées, pour l'export CSV (la plus récente en premier). */
    public List<Row> all(Filter filter) {
        return all(filter, TransactionSort.NEWEST, Integer.MAX_VALUE);
    }

    /** Au plus {@code limit} lignes filtrées, dans l'ordre de l'écran. */
    public List<Row> all(Filter filter, TransactionSort sort, int limit) {
        var where = Where.of(filter);
        return where.bind(jdbc.sql(SELECT + where.sql() + order(sort) + " LIMIT :limit"))
                .param("limit", limit)
                .query(TransactionQueries::row)
                .list();
    }

    /** Au plus {@code limit} identifiants du résultat filtré, dans l'ordre de la liste. */
    public List<UUID> ids(Filter filter, TransactionSort sort, int limit) {
        var where = Where.of(filter);
        return where.bind(jdbc.sql("SELECT t.id" + FROM + where.sql() + order(sort) + " LIMIT :limit"))
                .param("limit", limit)
                .query(UUID.class)
                .list();
    }

    /** Ce qu'il faut savoir d'une ligne pour décider en groupe (SPEC 011.2, R-07). */
    public record Candidate(
            UUID id,
            int version,
            TransactionType type,
            boolean countGap,
            TransactionStatus status,
            UUID createdBy,
            UUID accountId,
            long amount) {}

    /** Lignes candidates à une validation groupée, de la plus ancienne à la plus récente. */
    public List<Candidate> candidates(Filter filter) {
        var where = Where.of(filter);
        return where.bind(jdbc.sql(
                        "SELECT t.id, t.version, t.type, t.count_gap, t.status, t.created_by, t.account_id, t.amount"
                                + " FROM cash_transaction t" + where.sql()
                                + " ORDER BY t.transaction_date, t.created_at, t.id"))
                .query((rs, n) -> new Candidate(
                        rs.getObject("id", UUID.class),
                        rs.getInt("version"),
                        TransactionType.valueOf(rs.getString("type")),
                        rs.getBoolean("count_gap"),
                        TransactionStatus.valueOf(rs.getString("status")),
                        rs.getObject("created_by", UUID.class),
                        rs.getObject("account_id", UUID.class),
                        rs.getLong("amount")))
                .list();
    }

    public record HistoryEntry(String action, UUID userId, Instant at) {}

    /** Historique d'une opération, tiré du journal d'activité (qui, quoi, quand). */
    public List<HistoryEntry> history(UUID transactionId) {
        return jdbc.sql("SELECT action, user_id, created_at FROM audit_log WHERE content_type = 'CASH_TRANSACTION'"
                        + " AND content_id = :id ORDER BY created_at, id")
                .param("id", transactionId.toString())
                .query((rs, n) -> new HistoryEntry(
                        rs.getString("action"),
                        rs.getObject("user_id", UUID.class),
                        rs.getTimestamp("created_at").toInstant()))
                .list();
    }

    private static final String FROM = " FROM cash_transaction t"
            + " JOIN cash_account a ON a.id = t.account_id"
            + " LEFT JOIN cash_account ta ON ta.id = t.target_account_id"
            + " LEFT JOIN cash_category c ON c.id = t.category_id";

    private static final String SELECT = "SELECT t.id, t.type, t.transaction_date, t.amount, t.label, t.payee,"
            + " c.name_fr AS category_name, t.account_id, a.name AS account_name, ta.name AS target_account_name,"
            + " t.status, t.reversal_of_id, t.created_by, t.created_at, t.decided_by, t.reject_reason,"
            + " t.cancel_reason, " + DATE_PENDING
            + " AS awaits_date, (SELECT r.id FROM cash_receipt r WHERE r.transaction_id = t.id) AS receipt_id"
            + FROM;

    private static final String NEWEST_FIRST = "t.transaction_date DESC, t.created_at DESC, t.id DESC";

    /** Le texte est trié sur sa forme repliée, octet par octet : même ordre quelle que soit la langue du serveur. */
    private static String order(TransactionSort sort) {
        var way = sort.ascending() ? " ASC" : " DESC";
        var first = switch (sort.column()) {
            case DATE -> "t.transaction_date" + way + ", t.created_at" + way + ", t.id" + way;
            case LABEL -> "audit_fold(t.label) COLLATE \"C\"" + way;
            case CATEGORY -> "audit_fold(COALESCE(c.name_fr, 'Transfert')) COLLATE \"C\"" + way;
            case ACCOUNT -> "audit_fold(a.name) COLLATE \"C\"" + way;
            case AMOUNT ->
                "(CASE WHEN (t.type = 'EXPENSE') = (t.reversal_of_id IS NULL) THEN -t.amount ELSE t.amount END)" + way;
            // Ordre alphabétique des libellés affichés.
            case STATUS ->
                "(CASE WHEN t.status = 'PENDING' THEN 1 WHEN t.status = 'CANCELLED' THEN 2"
                        + " WHEN t.reversal_of_id IS NOT NULL THEN 3 WHEN t.status = 'REJECTED' THEN 4 ELSE 5 END)"
                        + way;
        };
        return " ORDER BY " + first + ", " + NEWEST_FIRST;
    }

    private static String tab(TransactionTab tab) {
        return switch (tab) {
            case ALL -> "TRUE";
            case PENDING -> "t.status = 'PENDING'";
            case INCOME, EXPENSE, TRANSFER -> "t.type = '" + tab.name() + "'";
        };
    }

    /** Clause des seuls filtres utiles ; toute valeur passe en paramètre, jamais dans le texte SQL. */
    private record Where(String sql, Map<String, Object> params) {

        static Where of(Filter filter) {
            var sql = new StringBuilder(" WHERE TRUE");
            var params = new HashMap<String, Object>();
            if (filter.from() != null) {
                sql.append(" AND t.transaction_date >= :from");
                params.put("from", filter.from());
            }
            if (filter.to() != null) {
                sql.append(" AND t.transaction_date <= :to");
                params.put("to", filter.to());
            }
            if (filter.accountId() != null) {
                sql.append(" AND (t.account_id = :account OR t.target_account_id = :account)");
                params.put("account", filter.accountId());
            }
            if (filter.categoryId() != null) {
                sql.append(" AND t.category_id = :category");
                params.put("category", filter.categoryId());
            }
            if (filter.type() != null) {
                sql.append(" AND t.type = :type");
                params.put("type", filter.type().name());
            }
            if (filter.status() != null) {
                sql.append(" AND t.status = :status");
                params.put("status", filter.status().name());
            }
            // « Enregistrée » ou « Validée » (BO-PC-Caisse) : la seconde a reçu la décision d'un administrateur.
            if (filter.decided() != null) {
                sql.append(filter.decided() ? " AND t.decided_by IS NOT NULL" : " AND t.decided_by IS NULL");
            }
            // « Date à confirmer » (SPEC 038) : un versement annulé n'en attend plus.
            if (filter.datePending() != null) {
                sql.append(filter.datePending() ? " AND " : " AND NOT ").append(DATE_PENDING);
            }
            if (filter.tab() != null) {
                sql.append(" AND ").append(tab(filter.tab()));
            }
            if (filter.ids() != null) {
                // Un seul paramètre, quel que soit le nombre de lignes choisies.
                sql.append(" AND t.id = ANY(CAST(:ids AS uuid[]))");
                params.put("ids", filter.ids().stream().map(UUID::toString).collect(Collectors.joining(",", "{", "}")));
            }
            var words = SearchFold.words(filter.q());
            for (int i = 0; i < words.size(); i++) {
                var word = ":word" + i;
                var accounts = "(SELECT id FROM cash_account WHERE audit_fold(name) LIKE " + word + ")";
                sql.append(" AND (t.search_text LIKE ").append(word);
                sql.append(" OR t.category_id IN (SELECT id FROM cash_category WHERE audit_fold(name_fr) LIKE ")
                        .append(word)
                        .append(")");
                sql.append(" OR t.account_id IN ").append(accounts);
                sql.append(" OR t.target_account_id IN ").append(accounts).append(")");
                params.put("word" + i, "%" + words.get(i).replaceAll("([\\\\%_])", "\\\\$1") + "%");
            }
            return new Where(sql.toString(), params);
        }

        JdbcClient.StatementSpec bind(JdbcClient.StatementSpec statement) {
            return statement.params(params);
        }
    }

    private static Row row(ResultSet rs, int n) throws SQLException {
        return new Row(
                rs.getObject("id", UUID.class),
                TransactionType.valueOf(rs.getString("type")),
                rs.getObject("transaction_date", LocalDate.class),
                rs.getLong("amount"),
                rs.getString("label"),
                rs.getString("payee"),
                rs.getString("category_name"),
                rs.getObject("account_id", UUID.class),
                rs.getString("account_name"),
                rs.getString("target_account_name"),
                TransactionStatus.valueOf(rs.getString("status")),
                rs.getObject("reversal_of_id", UUID.class),
                rs.getObject("receipt_id", UUID.class),
                rs.getObject("created_by", UUID.class),
                rs.getTimestamp("created_at").toInstant(),
                rs.getObject("decided_by", UUID.class),
                rs.getString("reject_reason"),
                rs.getString("cancel_reason"),
                rs.getBoolean("awaits_date"));
    }

    /** Liste des identifiants d'utilisateurs cités par des lignes, pour résoudre les noms d'un coup. */
    public static List<UUID> users(List<Row> rows) {
        var ids = new ArrayList<UUID>();
        for (var row : rows) {
            ids.add(row.createdBy());
            if (row.decidedBy() != null) {
                ids.add(row.decidedBy());
            }
        }
        return ids;
    }
}
