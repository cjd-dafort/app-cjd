package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.util.List;
import mr.cjd.site.cashbook.api.DueIncomes;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.support.TransactionTemplate;

/** SPEC 014, T005 : recettes de cotisation créées et annulées par le module membres. */
class DueIncomesTests extends CashBookIntegrationTest {

    @Autowired
    DueIncomes incomes;

    @Autowired
    TransactionTemplate transactions;

    @Test
    void recordsValidatedDueIncomeAndCancelsIt() {
        var session = openSession("ADMIN");
        var account = account(session.browser(), "Caisse cotisations", "CASH", 0);
        var id = transactions.execute(
                s -> incomes.record(account, LocalDate.now(), 500, "Cotisation 2026-2027", session.id()));
        assertThat(jdbc.queryForObject("select status from cash_transaction where id = ?", String.class, id))
                .isEqualTo("VALIDATED");
        assertThat(balance(session.browser(), account)).isEqualTo(500);
        assertThat(incomes.cancelled(List.of(id))).isEmpty();
        transactions.executeWithoutResult(s -> incomes.cancel(id, "Erreur", session.id()));
        assertThat(incomes.cancelled(List.of(id))).containsExactly(id);
        assertThat(balance(session.browser(), account)).isZero();
    }

    @Test
    void sameAmountSameDaySameAccountIsAccepted() {
        var session = openSession("TREASURER");
        var account = account(session.browser(), "Caisse jumelle", "CASH", 0);
        transactions.executeWithoutResult(s -> {
            incomes.record(account, LocalDate.now(), 500, "Cotisation 2026-2027", session.id());
            incomes.record(account, LocalDate.now(), 500, "Cotisation 2026-2027", session.id());
        });
        assertThat(balance(session.browser(), account)).isEqualTo(1000);
    }

    @Test
    void requiresTheCallerTransaction() {
        var session = openSession("TREASURER");
        var account = account(session.browser(), "Caisse hors transaction", "CASH", 0);
        assertThatThrownBy(() -> incomes.record(account, LocalDate.now(), 500, "x", session.id()))
                .isInstanceOf(IllegalTransactionStateException.class);
    }

    @Test
    void manualEntryOfDueCategoryIsStillRefused() {
        var browser = openSession("TREASURER").browser();
        var account = account(browser, "Caisse manuelle", "CASH", 0);
        expected(
                browser.post(BASE + "/transactions", body(with(income(account, 500, "x"), "categoryId", DUE))),
                HttpStatus.BAD_REQUEST);
    }
}
