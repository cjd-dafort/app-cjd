package mr.cjd.site.cashbook.infra;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.cashbook.domain.TransactionStatus;
import mr.cjd.site.cashbook.domain.TransactionType;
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

    /** Filtres du journal (FR-010) ; chaque critère nul est ignoré. */
    public record Filter(
            LocalDate from,
            LocalDate to,
            UUID accountId,
            UUID categoryId,
            TransactionType type,
            TransactionStatus status) {}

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
            String cancelReason) {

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

    public record Page(List<Row> items, int total, long incomeTotal, long expenseTotal) {}

    public Page journal(Filter filter, int page, int size) {
        var where = new StringBuilder(" WHERE 1 = 1");
        var params = new LinkedHashMap<String, Object>();
        where(filter, where, params);
        var total = bind(jdbc.sql("SELECT count(*) FROM cash_transaction t" + where), params)
                .query(Integer.class)
                .single();
        // Totaux de la sélection : opérations validées et non annulées, hors contre-passations (ADR-0007).
        var sums = bind(
                        jdbc.sql("SELECT COALESCE(sum(CASE WHEN t.type = 'INCOME' THEN t.amount END), 0) AS income,"
                                + " COALESCE(sum(CASE WHEN t.type = 'EXPENSE' THEN t.amount END), 0) AS expense"
                                + " FROM cash_transaction t" + where
                                + " AND t.status = 'VALIDATED' AND t.reversal_of_id IS NULL"),
                        params)
                .query((rs, n) -> new long[] {rs.getLong("income"), rs.getLong("expense")})
                .single();
        params.put("limit", size);
        params.put("offset", (long) page * size);
        var items = bind(jdbc.sql(SELECT + where + ORDER + " LIMIT :limit OFFSET :offset"), params)
                .query(TransactionQueries::row)
                .list();
        return new Page(items, total, sums[0], sums[1]);
    }

    /** Toutes les lignes filtrées, pour l'export CSV (même ordre que l'écran). */
    public List<Row> all(Filter filter) {
        var where = new StringBuilder(" WHERE 1 = 1");
        var params = new LinkedHashMap<String, Object>();
        where(filter, where, params);
        return bind(jdbc.sql(SELECT + where + ORDER), params)
                .query(TransactionQueries::row)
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

    private static final String SELECT = "SELECT t.id, t.type, t.transaction_date, t.amount, t.label, t.payee,"
            + " c.name_fr AS category_name, t.account_id, a.name AS account_name, ta.name AS target_account_name,"
            + " t.status, t.reversal_of_id, t.created_by, t.created_at, t.decided_by, t.reject_reason,"
            + " t.cancel_reason, (SELECT r.id FROM cash_receipt r WHERE r.transaction_id = t.id) AS receipt_id"
            + " FROM cash_transaction t"
            + " JOIN cash_account a ON a.id = t.account_id"
            + " LEFT JOIN cash_account ta ON ta.id = t.target_account_id"
            + " LEFT JOIN cash_category c ON c.id = t.category_id";

    private static final String ORDER = " ORDER BY t.transaction_date DESC, t.created_at DESC, t.id DESC";

    private static void where(Filter filter, StringBuilder where, Map<String, Object> params) {
        if (filter.from() != null) {
            where.append(" AND t.transaction_date >= :from");
            params.put("from", filter.from());
        }
        if (filter.to() != null) {
            where.append(" AND t.transaction_date <= :to");
            params.put("to", filter.to());
        }
        if (filter.accountId() != null) {
            where.append(" AND (t.account_id = :account OR t.target_account_id = :account)");
            params.put("account", filter.accountId());
        }
        if (filter.categoryId() != null) {
            where.append(" AND t.category_id = :category");
            params.put("category", filter.categoryId());
        }
        if (filter.type() != null) {
            where.append(" AND t.type = :type");
            params.put("type", filter.type().name());
        }
        if (filter.status() != null) {
            where.append(" AND t.status = :status");
            params.put("status", filter.status().name());
        }
    }

    private static JdbcClient.StatementSpec bind(JdbcClient.StatementSpec spec, Map<String, Object> params) {
        var result = spec;
        for (var entry : params.entrySet()) {
            result = result.param(entry.getKey(), entry.getValue());
        }
        return result;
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
                rs.getString("cancel_reason"));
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
