package mr.cjd.site.cashbook.infra;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import mr.cjd.site.cashbook.api.CashFigures;
import mr.cjd.site.cashbook.api.FiscalYear;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Implémentation de {@link CashFigures} : agrégats SQL sur les tables de la caisse (SPEC 015, research R-02, R-03). */
@Component
class CashFiguresQueries implements CashFigures {

    /** Recette ou dépense qui compte dans un rapport : validée, et pas une contre-passation (R-03). */
    private static final String COUNTED = "t.status = 'VALIDATED' AND t.reversal_of_id IS NULL";

    /** Effets signés des opérations sur chaque compte, selon la règle des soldes de l'écran Caisse (SPEC 013). */
    private static final String EFFECTS = "SELECT t.account_id AS account_id, t.transaction_date AS d, t.type AS type,"
            + " (CASE WHEN t.type = 'INCOME' THEN t.amount ELSE -t.amount END)"
            + " * (CASE WHEN t.reversal_of_id IS NULL THEN 1 ELSE -1 END) AS e"
            + " FROM cash_transaction t WHERE t.status IN ('VALIDATED', 'CANCELLED')"
            + " UNION ALL"
            + " SELECT t.target_account_id, t.transaction_date, t.type,"
            + " t.amount * (CASE WHEN t.reversal_of_id IS NULL THEN 1 ELSE -1 END)"
            + " FROM cash_transaction t WHERE t.target_account_id IS NOT NULL"
            + " AND t.status IN ('VALIDATED', 'CANCELLED')";

    private final JdbcClient jdbc;

    CashFiguresQueries(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public YearFigures year(FiscalYear year, LocalDate today) {
        var from = year.firstDay();
        var to = today.isBefore(year.lastDay()) ? today : year.lastDay();
        var totals = jdbc.sql("SELECT COALESCE(sum(t.amount) FILTER (WHERE t.type = 'INCOME'), 0) AS income,"
                        + " COALESCE(sum(t.amount) FILTER (WHERE t.type = 'EXPENSE'), 0) AS expense,"
                        + " count(*) AS n"
                        + " FROM cash_transaction t WHERE " + COUNTED
                        + " AND t.transaction_date BETWEEN :from AND :to")
                .param("from", from)
                .param("to", to)
                .query((rs, n) -> new long[] {rs.getLong("income"), rs.getLong("expense"), rs.getLong("n")})
                .single();
        var byCategory = jdbc.sql("SELECT t.type, c.id, c.name_fr, c.name_ar, sum(t.amount) AS amount"
                        + " FROM cash_transaction t JOIN cash_category c ON c.id = t.category_id"
                        + " WHERE " + COUNTED + " AND t.type IN ('INCOME', 'EXPENSE')"
                        + " AND t.transaction_date BETWEEN :from AND :to"
                        + " GROUP BY t.type, c.id, c.name_fr, c.name_ar ORDER BY amount DESC, c.name_fr")
                .param("from", from)
                .param("to", to)
                .query((rs, n) -> new Object[] {
                    rs.getString("type"),
                    new CategoryAmount(
                            rs.getObject("id", UUID.class),
                            rs.getString("name_fr"),
                            rs.getString("name_ar"),
                            rs.getLong("amount"))
                })
                .list();
        var income = new ArrayList<CategoryAmount>();
        var expense = new ArrayList<CategoryAmount>();
        for (var row : byCategory) {
            ("INCOME".equals(row[0]) ? income : expense).add((CategoryAmount) row[1]);
        }
        var months = new LinkedHashMap<String, long[]>();
        for (var month = YearMonth.from(year.firstDay());
                !month.isAfter(YearMonth.from(year.lastDay()));
                month = month.plusMonths(1)) {
            months.put(month.toString(), new long[2]);
        }
        jdbc.sql("SELECT to_char(t.transaction_date, 'YYYY-MM') AS month,"
                        + " COALESCE(sum(t.amount) FILTER (WHERE t.type = 'INCOME'), 0) AS income,"
                        + " COALESCE(sum(t.amount) FILTER (WHERE t.type = 'EXPENSE'), 0) AS expense"
                        + " FROM cash_transaction t WHERE " + COUNTED
                        + " AND t.transaction_date BETWEEN :from AND :to GROUP BY 1")
                .param("from", from)
                .param("to", to)
                .query((ResultSet rs) -> {
                    var cell = months.get(rs.getString("month"));
                    if (cell != null) {
                        cell[0] = rs.getLong("income");
                        cell[1] = rs.getLong("expense");
                    }
                });
        var monthly = new ArrayList<MonthAmounts>();
        months.forEach((month, cell) -> monthly.add(new MonthAmounts(month, cell[0], cell[1])));
        var pending = jdbc.sql("SELECT count(*) FROM cash_transaction t WHERE t.status = 'PENDING'"
                        + " AND t.type = 'EXPENSE' AND t.transaction_date BETWEEN :from AND :to")
                .param("from", from)
                .param("to", to)
                .query(Integer.class)
                .single();
        var transfers = jdbc.sql("SELECT COALESCE(sum(t.amount), 0) FROM cash_transaction t WHERE t.type = 'TRANSFER'"
                        + " AND t.status IN ('VALIDATED', 'CANCELLED') AND t.transaction_date BETWEEN :from AND :to")
                .param("from", from)
                .param("to", to)
                .query(Long.class)
                .single();
        var pendingDates = jdbc.sql("SELECT count(DISTINCT COALESCE(t.date_group_id, t.id)) AS n,"
                        + " COALESCE(sum(t.amount), 0) AS amount FROM cash_transaction t WHERE "
                        + TransactionQueries.DATE_PENDING + " AND t.transaction_date BETWEEN :from AND :to")
                .param("from", from)
                .param("to", to)
                .query((rs, n) -> new PendingDates(rs.getInt("n"), rs.getLong("amount")))
                .single();
        return new YearFigures(
                year,
                to,
                totals[0],
                totals[1],
                List.copyOf(income),
                List.copyOf(expense),
                List.copyOf(monthly),
                accounts(from, to),
                pending,
                (int) totals[2],
                transfers,
                pendingDates);
    }

    /**
     * Soldes par compte au début et à la fin de la période ; un compte ouvert pendant la période y apporte son solde
     * d'ouverture en entrée ; un compte ouvert après la période n'apparaît que s'il porte des opérations datées de la
     * période (son solde d'ouverture n'est alors pas compté).
     */
    private List<AccountYear> accounts(LocalDate from, LocalDate to) {
        return jdbc.sql("WITH eff AS (" + EFFECTS + ")"
                        + " SELECT a.name, a.active,"
                        + " (CASE WHEN a.created_at::date < :from THEN a.opening_balance ELSE 0 END)"
                        + "   + COALESCE(sum(eff.e) FILTER (WHERE eff.d < :from), 0) AS opening,"
                        + " (CASE WHEN a.created_at::date BETWEEN :from AND :to THEN a.opening_balance ELSE 0 END)"
                        + "   + COALESCE(sum(eff.e) FILTER (WHERE eff.d BETWEEN :from AND :to AND eff.e > 0), 0)"
                        + "   AS inflow,"
                        + " COALESCE(-sum(eff.e) FILTER (WHERE eff.d BETWEEN :from AND :to AND eff.e < 0), 0)"
                        + "   AS outflow"
                        + " FROM cash_account a LEFT JOIN eff ON eff.account_id = a.id"
                        + " GROUP BY a.id, a.name, a.active, a.opening_balance, a.created_at"
                        + " HAVING a.created_at::date <= :to OR count(eff.e) FILTER (WHERE eff.d <= :to) > 0"
                        + " ORDER BY a.created_at, a.name")
                .param("from", from)
                .param("to", to)
                .query((rs, n) -> {
                    long opening = rs.getLong("opening");
                    long inflow = rs.getLong("inflow");
                    long outflow = rs.getLong("outflow");
                    return new AccountYear(
                            rs.getString("name"),
                            rs.getBoolean("active"),
                            opening,
                            inflow,
                            outflow,
                            opening + inflow - outflow);
                })
                .list();
    }

    private static final String LINE_COLUMNS = "SELECT t.id, t.transaction_date, t.type, t.amount, t.category_id,"
            + " c.name_fr AS category_fr, t.label, t.status, t.reversal_of_id, r.id AS receipt_id,"
            + " r.content_type AS receipt_content_type, " + TransactionQueries.DATE_PENDING + " AS awaits_date";

    private static final String LINE_TABLES =
            " FROM cash_transaction t LEFT JOIN cash_category c ON c.id = t.category_id"
                    + " LEFT JOIN cash_receipt r ON r.transaction_id = t.id";

    private static final String LINE = LINE_COLUMNS + LINE_TABLES;

    @Override
    public List<TransactionLine> transactions(Collection<UUID> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        return jdbc.sql(LINE + " WHERE t.id IN (:ids) ORDER BY t.transaction_date, t.created_at, t.id")
                .param("ids", ids)
                .query(CashFiguresQueries::line)
                .list();
    }

    @Override
    public Optional<TransactionLine> transaction(UUID id) {
        return jdbc.sql(LINE + " WHERE t.id = :id")
                .param("id", id)
                .query(CashFiguresQueries::line)
                .optional();
    }

    @Override
    public void lock(Collection<UUID> ids) {
        if (!ids.isEmpty()) {
            jdbc.sql("SELECT id FROM cash_transaction WHERE id IN (:ids) ORDER BY id FOR NO KEY UPDATE")
                    .param("ids", ids)
                    .query(UUID.class)
                    .list();
        }
    }

    @Override
    public AllocatableLines allocatable(AllocatableSearch search) {
        var where = new StringBuilder(" WHERE t.type IN ('INCOME', 'EXPENSE') AND t.status IN ('VALIDATED', 'PENDING')"
                + " AND NOT t.date_pending AND t.reversal_of_id IS NULL AND t.id <> ALL (CAST(:excluded AS uuid[]))");
        var params = new HashMap<String, Object>();
        // Un seul paramètre, quel que soit le nombre d'opérations déjà rattachées.
        params.put(
                "excluded", search.excluded().stream().map(UUID::toString).collect(Collectors.joining(",", "{", "}")));
        if (search.text() != null) {
            where.append(" AND position(audit_fold(:text) IN audit_fold(t.label)) > 0");
            params.put("text", search.text());
        }
        if (search.type() != null) {
            where.append(" AND t.type = :type");
            params.put("type", search.type());
        }
        if (search.from() != null) {
            where.append(" AND t.transaction_date BETWEEN :from AND :to");
            params.put("from", search.from());
            params.put("to", search.to());
        }
        int total = jdbc.sql("SELECT count(*) FROM cash_transaction t" + where)
                .params(params)
                .query(Integer.class)
                .single();
        params.put("limit", search.limit());
        var lines = jdbc.sql(LINE + where + " ORDER BY t.transaction_date DESC, t.created_at DESC, t.id DESC"
                        + " LIMIT :limit")
                .params(params)
                .query(CashFiguresQueries::line)
                .list();
        return new AllocatableLines(total, lines);
    }

    private static TransactionLine line(ResultSet rs, int n) throws SQLException {
        var status = rs.getString("status");
        boolean reversal = rs.getObject("reversal_of_id") != null;
        return new TransactionLine(
                rs.getObject("id", UUID.class),
                rs.getObject("transaction_date", LocalDate.class),
                rs.getString("type"),
                rs.getLong("amount"),
                rs.getObject("category_id", UUID.class),
                rs.getString("category_fr"),
                rs.getString("label"),
                status,
                reversal,
                "VALIDATED".equals(status) && !reversal,
                rs.getObject("receipt_id", UUID.class),
                rs.getString("receipt_content_type"),
                rs.getBoolean("awaits_date"));
    }

    @Override
    public List<Category> expenseCategories() {
        return jdbc.sql("SELECT id, name_fr, name_ar, active FROM cash_category WHERE direction = 'EXPENSE'"
                        + " ORDER BY name_fr")
                .query((rs, n) -> new Category(
                        rs.getObject("id", UUID.class),
                        rs.getString("name_fr"),
                        rs.getString("name_ar"),
                        rs.getBoolean("active")))
                .list();
    }

    @Override
    public Optional<Category> otherIncomeCategory() {
        return jdbc.sql("SELECT id, name_fr, name_ar, active FROM cash_category WHERE id = :id")
                .param("id", OTHER_INCOME_CATEGORY)
                .query((rs, n) -> new Category(
                        rs.getObject("id", UUID.class),
                        rs.getString("name_fr"),
                        rs.getString("name_ar"),
                        rs.getBoolean("active")))
                .optional();
    }

    @Override
    public int donationCount(FiscalYear year, LocalDate today) {
        var to = today.isBefore(year.lastDay()) ? today : year.lastDay();
        return jdbc.sql("SELECT count(*) FROM cash_transaction t WHERE " + COUNTED
                        + " AND t.type = 'INCOME' AND t.category_id = :category"
                        + " AND t.transaction_date BETWEEN :from AND :to")
                .param("category", DONATION_CATEGORY)
                .param("from", year.firstDay())
                .param("to", to)
                .query(Integer.class)
                .single();
    }

    @Override
    public List<FiscalYear> years() {
        return jdbc.sql("SELECT DISTINCT CASE WHEN extract(month FROM transaction_date) >= 9"
                        + " THEN extract(year FROM transaction_date) ELSE extract(year FROM transaction_date) - 1"
                        + " END::int AS start FROM cash_transaction ORDER BY start DESC")
                .query((rs, n) -> new FiscalYear(rs.getInt("start")))
                .list();
    }
}
