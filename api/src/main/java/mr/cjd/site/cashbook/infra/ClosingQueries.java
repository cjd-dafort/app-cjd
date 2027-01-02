package mr.cjd.site.cashbook.infra;

import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Clôture du mois et contrôles d'espèces (SPEC 013.3) : verrous, mois clôturés et chiffres des vérifications. */
@Component
public class ClosingQueries {

    /** Sans les opérations inverses : même règle que les totaux du journal. */
    private static final String IN_MONTH =
            " FROM cash_transaction t WHERE t.reversal_of_id IS NULL" + " AND t.transaction_date BETWEEN :from AND :to";

    private final JdbcClient jdbc;

    ClosingQueries(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Saisie : attend une clôture en cours. Même verrou que le déclencheur {@code cash_transaction_month_guard}. */
    public void lockForEntry() {
        lock("pg_advisory_xact_lock_shared");
    }

    /** Clôture : attend les saisies en cours et bloque les suivantes jusqu'à la fin de la transaction. */
    public void lockForClosing() {
        lock("pg_advisory_xact_lock");
    }

    private void lock(String function) {
        jdbc.sql("SELECT 1 FROM " + function + "(13, 3)").query(Integer.class).list();
    }

    public record Closing(YearMonth month, UUID closedBy, Instant closedAt) {}

    public Optional<Closing> last() {
        return jdbc.sql("SELECT month, closed_by, closed_at FROM cash_month_closing ORDER BY month DESC LIMIT 1")
                .query((rs, n) -> new Closing(
                        YearMonth.from(rs.getObject("month", LocalDate.class)),
                        rs.getObject("closed_by", UUID.class),
                        rs.getTimestamp("closed_at").toInstant()))
                .optional();
    }

    public Optional<YearMonth> firstTransactionMonth() {
        return jdbc.sql("SELECT transaction_date FROM cash_transaction ORDER BY transaction_date LIMIT 1")
                .query(LocalDate.class)
                .optional()
                .map(YearMonth::from);
    }

    public void insert(YearMonth month, Figures figures, UUID admin, Instant now) {
        jdbc.sql("INSERT INTO cash_month_closing (month, income, expense, balance, pending_count, closed_by, closed_at)"
                        + " VALUES (:month, :income, :expense, :balance, :pending, :by, :at)")
                .param("month", month.atDay(1))
                .param("income", figures.income())
                .param("expense", figures.expense())
                .param("balance", figures.balance())
                .param("pending", figures.pendingCount())
                .param("by", admin)
                .param("at", OffsetDateTime.ofInstant(now, ZoneOffset.UTC))
                .update();
    }

    /** Chiffres d'un mois. Une dépense refusée ne compte nulle part ; un écart de caisse n'a pas de justificatif. */
    public record Figures(
            int pendingCount,
            int expenseCount,
            int missingReceipts,
            long income,
            long expense,
            long balance,
            int operationCount) {}

    public Figures figures(YearMonth month) {
        var balance = jdbc.sql("SELECT COALESCE(sum(a.opening_balance), 0)"
                        + " + COALESCE((SELECT sum(e.effect) FROM (" + TransactionQueries.EFFECTS + ") e"
                        + "   JOIN cash_account b ON b.id = e.account_id AND b.active WHERE e.day <= :to), 0)"
                        + " FROM cash_account a WHERE a.active")
                .param("to", month.atEndOfMonth())
                .query(Long.class)
                .single();
        var expenses = "t.type = 'EXPENSE' AND NOT t.count_gap AND t.status IN ('PENDING', 'VALIDATED')";
        return jdbc.sql("SELECT count(*) FILTER (WHERE t.status = 'PENDING') AS pending,"
                        + " count(*) FILTER (WHERE " + expenses + ") AS expenses,"
                        + " count(*) FILTER (WHERE t.status = 'VALIDATED') AS operations,"
                        // Les frais d'un transfert ont le justificatif du transfert (SPEC 013.5).
                        + " count(*) FILTER (WHERE " + expenses + " AND t.fee_of_id IS NULL AND NOT EXISTS"
                        + "   (SELECT 1 FROM cash_receipt r WHERE r.transaction_id = t.id)) AS missing,"
                        + " COALESCE(sum(t.amount) FILTER (WHERE t.type = 'INCOME' AND t.status = 'VALIDATED'), 0)"
                        + "   AS income,"
                        + " COALESCE(sum(t.amount) FILTER (WHERE t.type = 'EXPENSE' AND t.status = 'VALIDATED'), 0)"
                        + "   AS expense" + IN_MONTH)
                .param("from", month.atDay(1))
                .param("to", month.atEndOfMonth())
                .query((rs, n) -> new Figures(
                        rs.getInt("pending"),
                        rs.getInt("expenses"),
                        rs.getInt("missing"),
                        rs.getLong("income"),
                        rs.getLong("expense"),
                        balance,
                        rs.getInt("operations")))
                .single();
    }

    /** Versements repris, tous mois confondus, dont la date reste à confirmer ; les parts d'un versement comptent pour un. */
    public int datesPending() {
        return jdbc.sql("SELECT count(DISTINCT COALESCE(t.date_group_id, t.id)) FROM cash_transaction t WHERE "
                        + TransactionQueries.DATE_PENDING)
                .query(Integer.class)
                .single();
    }

    /** Recettes de cotisation du mois, non annulées. */
    public List<UUID> dues(YearMonth month) {
        return jdbc.sql("SELECT t.id" + IN_MONTH + " AND t.status = 'VALIDATED'"
                        + " AND t.category_id = (SELECT id FROM cash_category WHERE system_code = 'DUE')")
                .param("from", month.atDay(1))
                .param("to", month.atEndOfMonth())
                .query(UUID.class)
                .list();
    }

    /** Ce qui attend une validation sur un compte : dépenses déjà payées mais hors solde, et écart de caisse. */
    public record AccountPending(long expenses, boolean gap) {}

    public AccountPending pending(UUID accountId) {
        return jdbc.sql("SELECT COALESCE(sum(amount) FILTER (WHERE NOT count_gap), 0) AS expenses,"
                        + " count(*) FILTER (WHERE count_gap) > 0 AS gap"
                        + " FROM cash_transaction WHERE status = 'PENDING' AND account_id = :account")
                .param("account", accountId)
                .query((rs, n) -> new AccountPending(rs.getLong("expenses"), rs.getBoolean("gap")))
                .single();
    }
}
