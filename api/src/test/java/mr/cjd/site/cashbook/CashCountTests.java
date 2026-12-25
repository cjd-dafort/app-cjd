package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** SPEC 013.3, US1 : contrôle des espèces et opération « Écart de caisse ». */
class CashCountTests extends CashBookIntegrationTest {

    private TestHttpClient.Reply count(TestHttpClient browser, UUID account, Object counted, long seen) {
        return browser.post(
                BASE + "/counts",
                body(Map.of("accountId", account, "countedAmount", counted, "theoreticalBalance", seen)));
    }

    private JsonNode gapOperation(TestHttpClient browser) {
        var id = jdbc.queryForObject("select id from cash_transaction where count_gap", UUID.class);
        return json(expected(browser.get(BASE + "/transactions/" + id), HttpStatus.OK));
    }

    private void decide(TestHttpClient browser, JsonNode operation, String decision, HttpStatus status) {
        expected(
                browser.post(
                        BASE + "/transactions/" + id(operation) + "/" + decision,
                        versioned(id(operation), body(Map.of("reason", "Recompté")))),
                status);
    }

    @Test
    void exactCountIsKeptWithoutOperation() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 18400);
        account(treasurer, "Bankily", "BANKILY", 500);

        var result = json(expected(count(treasurer, cash, 18400, 18400), HttpStatus.CREATED));

        assertThat(result.get("last").get("gap").asLong()).isZero();
        assertThat(result.get("last").get("by").asString()).isNotBlank();
        assertThat(jdbc.queryForObject("select count(*) from cash_transaction", Integer.class))
                .isZero();
        assertThat(auditActions()).contains("cash.count.recorded");
        assertThat(json(treasurer.get(BASE + "/counts")).size()).isEqualTo(1);
    }

    @Test
    void shortageWaitsForAnotherAdministrator() {
        var author = openSession("ADMIN").browser();
        var cash = account(author, "Espèces", "CASH", 18400);

        var result = json(expected(count(author, cash, 18000, 18400), HttpStatus.CREATED));
        assertThat(result.get("last").get("gap").asLong()).isEqualTo(-400);
        assertThat(result.get("pendingGap").asBoolean()).isTrue();
        assertThat(balance(author, cash)).isEqualTo(18400);

        var operation = gapOperation(author);
        assertThat(operation.get("type").asString()).isEqualTo("EXPENSE");
        assertThat(operation.get("status").asString()).isEqualTo("PENDING");
        assertThat(operation.get("label").asString()).isEqualTo("Écart de caisse");
        assertThat(operation.get("countGap").asBoolean()).isTrue();
        assertThat(operation.get("canEdit").asBoolean()).isFalse();

        decide(author, operation, "validate", HttpStatus.FORBIDDEN);
        decide(openSession("ADMIN").browser(), operation, "validate", HttpStatus.OK);
        assertThat(balance(author, cash)).isEqualTo(18000);
    }

    @Test
    void surplusIsAnIncomeToValidateAndCanBeRejected() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 100);
        expected(count(treasurer, cash, 150, 100), HttpStatus.CREATED);
        var admin = openSession("ADMIN").browser();

        assertThat(gapOperation(admin).get("type").asString()).isEqualTo("INCOME");
        decide(admin, gapOperation(admin), "reject", HttpStatus.OK);
        assertThat(balance(admin, cash)).isEqualTo(100);

        // Écart refusé : on peut recompter, puis valider.
        expected(count(treasurer, cash, 160, 100), HttpStatus.CREATED);
        var second = jdbc.queryForObject(
                "select id from cash_transaction where count_gap and status = 'PENDING'", UUID.class);
        expected(admin.post(BASE + "/transactions/" + second + "/validate", versioned(second, "{}")), HttpStatus.OK);
        assertThat(balance(admin, cash)).isEqualTo(160);
    }

    @Test
    void staleBalanceSecondGapAndInvalidInputAreRefused() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 100);
        var bank = account(treasurer, "Banque", "BANK", 100);

        expected(count(treasurer, cash, 90, 80), HttpStatus.CONFLICT);
        expected(count(treasurer, cash, 12.5, 100), HttpStatus.BAD_REQUEST);
        expected(count(treasurer, cash, -1, 100), HttpStatus.BAD_REQUEST);
        expected(count(treasurer, bank, 100, 100), HttpStatus.BAD_REQUEST);
        expected(count(treasurer, cash, 90, 100), HttpStatus.CREATED);
        expected(count(treasurer, cash, 90, 100), HttpStatus.CONFLICT);
        assertThat(jdbc.queryForObject("select count(*) from cash_count", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void countedAccountKeepsItsOpeningBalance() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 18400);
        expected(count(treasurer, cash, 18400, 18400), HttpStatus.CREATED);

        expected(
                treasurer.call("PATCH", BASE + "/accounts/" + cash, body(Map.of("openingBalance", 18000))),
                HttpStatus.CONFLICT);
        expected(treasurer.call("DELETE", BASE + "/accounts/" + cash, ""), HttpStatus.CONFLICT);
        assertThat(balance(treasurer, cash)).isEqualTo(18400);
    }

    @Test
    void pendingCashExpensesAreReported() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 1000);
        record(treasurer, expense(cash, 300, "Taxi", receipt(treasurer)));

        var row = json(treasurer.get(BASE + "/counts")).get(0);
        assertThat(row.get("balance").asLong()).isEqualTo(1000);
        assertThat(row.get("pendingExpenses").asLong()).isEqualTo(300);
        assertThat(row.get("pendingGap").asBoolean()).isFalse();
    }

    @Test
    void gapCategoriesAreNotOfferedForEntry() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 1000);
        var fields = with(
                expense(cash, 10, "Faux écart", receipt(treasurer)),
                "categoryId",
                "00000000-0000-7013-8000-000000000101");
        expected(treasurer.post(BASE + "/transactions", body(fields)), HttpStatus.BAD_REQUEST);
    }
}
