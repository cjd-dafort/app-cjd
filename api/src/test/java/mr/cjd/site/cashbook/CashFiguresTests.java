package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import mr.cjd.site.cashbook.api.CashFigures;
import mr.cjd.site.reports.ReportsIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** SPEC 015, T007 : règle de comptage des rapports (research R-03) et soldes identiques à l'écran Caisse. */
class CashFiguresTests extends ReportsIntegrationTest {

    @Autowired
    CashFigures figures;

    @Test
    void countsOnlyValidatedNonReversedIncomeAndExpense() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 1000);
        var bank = account(admin, "Banque", "BANK", 0);
        incomeOn(admin, cash, day(1), 5000, DONATION);
        var wrong = incomeOn(admin, cash, day(2), 700, DONATION);
        cancel(admin, wrong);
        expenseOn(admin, cash, day(3), 1200, COURSES);
        pendingExpenseOn(admin, cash, day(4), 300, TRANSPORT);
        record(admin, with(transfer(cash, bank, 2000), "date", day(5).toString()));

        var year = figures.year(currentYear(), LocalDate.now());

        assertThat(year.income()).isEqualTo(5000);
        assertThat(year.expense()).isEqualTo(1200);
        assertThat(year.result()).isEqualTo(3800);
        assertThat(year.pendingExpenses()).isEqualTo(1);
        assertThat(year.incomeByCategory())
                .extracting(CashFigures.CategoryAmount::amount)
                .containsExactly(5000L);
        assertThat(year.expenseByCategory())
                .extracting(CashFigures.CategoryAmount::categoryId)
                .containsExactly(COURSES);
        assertThat(year.monthly()).hasSize(12);
        assertThat(year.monthly().stream()
                        .mapToLong(CashFigures.MonthAmounts::income)
                        .sum())
                .isEqualTo(5000);
        // Disponible = somme des soldes de l'écran Caisse ; le transfert apparaît en entrée et en sortie.
        assertThat(year.available()).isEqualTo(total(admin));
        var bankYear = year.accounts().stream()
                .filter(a -> a.name().equals("Banque"))
                .findFirst()
                .orElseThrow();
        assertThat(bankYear.inflow()).isEqualTo(2000);
        assertThat(bankYear.closing()).isEqualTo(balance(admin, bank));
        var cashYear = year.accounts().stream()
                .filter(a -> a.name().equals("Espèces"))
                .findFirst()
                .orElseThrow();
        assertThat(cashYear.closing()).isEqualTo(balance(admin, cash));
        assertThat(cashYear.opening() + cashYear.inflow() - cashYear.outflow()).isEqualTo(cashYear.closing());
    }

    @Test
    void donationCountFollowsTheFixedCategoryAfterRenaming() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, day(1), 1000, DONATION);
        incomeOn(admin, cash, day(2), 2000, DONATION);
        cancel(admin, incomeOn(admin, cash, day(3), 500, DONATION));
        assertThat(figures.donationCount(currentYear(), LocalDate.now())).isEqualTo(2);

        try {
            expected(
                    admin.patch(
                            BASE + "/categories/" + DONATION, body(java.util.Map.of("nameFr", "Dons de particuliers"))),
                    HttpStatus.OK);
            assertThat(figures.donationCount(currentYear(), LocalDate.now())).isEqualTo(2);
        } finally {
            // Catégorie initiale à identifiant fixe : non recréée entre les tests, son nom est remis.
            jdbc.update("update cash_category set name_fr = 'Don' where id = ?::uuid", DONATION.toString());
        }
    }

    @Test
    void transactionLinesAndYears() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        var income = incomeOn(admin, cash, day(1), 1000, DONATION);
        var reversal = cancel(admin, income);
        var lines = figures.transactions(List.of(income, reversal));
        assertThat(lines).hasSize(2);
        assertThat(lines).allMatch(l -> !l.counted());
        assertThat(figures.transaction(reversal).orElseThrow().reversal()).isTrue();
        assertThat(figures.years()).containsExactly(currentYear());
        assertThat(figures.expenseCategories())
                .extracting(CashFigures.Category::id)
                .contains(COURSES, TRANSPORT);
    }
}
