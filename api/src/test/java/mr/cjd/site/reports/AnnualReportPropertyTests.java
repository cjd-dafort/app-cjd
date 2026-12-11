package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Random;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** SC-001 : sur 500 opérations aléatoires, les totaux égalent la somme des opérations validées non annulées. */
class AnnualReportPropertyTests extends ReportsIntegrationTest {

    @Test
    void totalsMatchTheCountingRuleAndStayFast() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        var bank = account(admin, "Banque", "BANK", 0);
        var author = jdbc.queryForObject("select id from users where role = 'ADMIN' limit 1", UUID.class);
        var random = new Random(2026);
        long income = 0;
        long expense = 0;
        var start = currentYear().firstDay();
        int days = (int) Math.max(0, java.time.temporal.ChronoUnit.DAYS.between(start, java.time.LocalDate.now()));
        for (int i = 0; i < 500; i++) {
            var date = start.plusDays(random.nextInt(days + 1));
            long amount = 1 + random.nextInt(50_000);
            int kind = random.nextInt(6);
            String type = kind < 2 ? "INCOME" : kind < 5 ? "EXPENSE" : "TRANSFER";
            String status = switch (random.nextInt(5)) {
                case 0 -> "PENDING";
                case 1 -> "REJECTED";
                default -> "VALIDATED";
            };
            if (type.equals("INCOME") || type.equals("TRANSFER")) {
                status = "VALIDATED";
            }
            var id = insert(type, date, amount, cash, type.equals("TRANSFER") ? bank : null, status, null, author);
            boolean cancelled = status.equals("VALIDATED") && random.nextInt(8) == 0;
            if (cancelled) {
                jdbc.update(
                        "update cash_transaction set status = 'CANCELLED', cancelled_at = now(), cancelled_by = ?,"
                                + " cancel_reason = 'Erreur' where id = ?",
                        author,
                        id);
                insert(type, date, amount, cash, type.equals("TRANSFER") ? bank : null, "VALIDATED", id, author);
            } else if (status.equals("VALIDATED")) {
                if (type.equals("INCOME")) {
                    income += amount;
                } else if (type.equals("EXPENSE")) {
                    expense += amount;
                }
            }
        }
        long begin = System.nanoTime();
        var report =
                getJson(admin, "/api/admin/reports/annual?year=" + currentYear().start());
        long millis = (System.nanoTime() - begin) / 1_000_000;

        assertThat(report.get("income").asLong()).isEqualTo(income);
        assertThat(report.get("expense").asLong()).isEqualTo(expense);
        assertThat(report.get("available").asLong()).isEqualTo(total(admin));
        long monthlyIncome = 0;
        for (var month : report.get("monthly")) {
            monthlyIncome += month.get("income").asLong();
        }
        assertThat(monthlyIncome).isEqualTo(income);
        assertThat(millis).isLessThan(3_000);
    }

    private UUID insert(
            String type,
            java.time.LocalDate date,
            long amount,
            UUID account,
            UUID target,
            String status,
            UUID reversalOf,
            UUID author) {
        var id = UUID.randomUUID();
        UUID category = type.equals("INCOME") ? DONATION : type.equals("EXPENSE") ? COURSES : null;
        jdbc.update(
                "insert into cash_transaction (id, type, transaction_date, amount, account_id, target_account_id,"
                        + " category_id, label, status, reject_reason, reversal_of_id, created_by, created_at)"
                        + " values (?, ?, ?, ?, ?, ?, ?, 'Opération', ?, ?, ?, ?, now())",
                id,
                type,
                date,
                amount,
                account,
                target,
                category,
                status,
                status.equals("REJECTED") ? "Pièce illisible" : null,
                reversalOf,
                author);
        return id;
    }
}
