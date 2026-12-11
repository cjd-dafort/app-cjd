package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US1.1 à US1.6 : bilan de l'exercice (FR-003). */
class AnnualReportTests extends ReportsIntegrationTest {

    private static final String ANNUAL = "/api/admin/reports/annual?year=";

    @Test
    void fourFiguresCategoriesMonthsAndAccounts() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 2000);
        var bank = account(admin, "Banque", "BANK", 0);
        incomeOn(admin, cash, day(1), 30_000, DONATION);
        incomeOn(admin, cash, day(2), 10_000, DONATION);
        expenseOn(admin, cash, day(3), 9_000, COURSES);
        expenseOn(admin, cash, day(4), 3_000, TRANSPORT);
        pendingExpenseOn(treasurer(), cash, day(5), 999, TRANSPORT);
        record(admin, with(transfer(cash, bank, 5_000), "date", day(6).toString()));

        var report = getJson(treasurer(), ANNUAL + currentYear().start());

        assertThat(report.get("label").asString()).isEqualTo(currentYear().label());
        assertThat(report.get("closed").asBoolean()).isFalse();
        assertThat(report.get("income").asLong()).isEqualTo(40_000);
        assertThat(report.get("expense").asLong()).isEqualTo(12_000);
        assertThat(report.get("result").asLong()).isEqualTo(28_000);
        assertThat(report.get("available").asLong()).isEqualTo(30_000).isEqualTo(total(admin));
        var expenses = report.get("expenseByCategory");
        assertThat(expenses.get(0).get("label").asString()).isEqualTo("Cours et fournitures");
        assertThat(expenses.get(0).get("percent").asInt()).isEqualTo(75);
        assertThat(expenses.get(1).get("percent").asInt()).isEqualTo(25);
        assertThat(report.get("monthly")).hasSize(12);
        assertThat(report.get("monthly").get(0).get("month").asString())
                .isEqualTo(currentYear().start() + "-09");
        assertThat(report.get("pendingExpenses").asInt()).isEqualTo(1);
        assertThat(report.get("accounts")).hasSize(2);
        var totals = report.get("totals");
        // Hors transferts : entrées = ouverture du compte créé pendant l'exercice + recettes ; sorties = dépenses.
        assertThat(totals.get("inflow").asLong()).isEqualTo(42_000);
        assertThat(totals.get("outflow").asLong()).isEqualTo(12_000);
        assertThat(totals.get("closing").asLong()).isEqualTo(30_000);
    }

    @Test
    void cancelledIncomeIsNeutralized() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        cancel(admin, incomeOn(admin, cash, day(1), 7_000, DONATION));
        var report = getJson(admin, ANNUAL + currentYear().start());
        assertThat(report.get("income").asLong()).isZero();
        assertThat(report.get("incomeByCategory")).isEmpty();
        assertThat(report.get("available").asLong()).isZero();
    }

    @Test
    void emptyPastYearAndFutureYear() {
        var admin = openSession("ADMIN").browser();
        var past = getJson(admin, ANNUAL + (currentYear().start() - 3));
        assertThat(past.get("closed").asBoolean()).isTrue();
        assertThat(past.get("income").asLong()).isZero();
        assertThat(past.get("monthly")).hasSize(12);
        expected(admin.get(ANNUAL + (currentYear().start() + 1)), HttpStatus.BAD_REQUEST);
        expected(admin.get("/api/admin/reports/annual"), HttpStatus.BAD_REQUEST);
    }

    @Test
    void yearsIncludeTheCurrentOne() {
        var admin = openSession("ADMIN").browser();
        var years = getJson(admin, "/api/admin/reports/years");
        assertThat(years.get(0).get("year").asInt()).isEqualTo(currentYear().start());
        assertThat(years.get(0).get("closed").asBoolean()).isFalse();
    }
}
