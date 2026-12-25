package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.YearMonth;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** SPEC 013.3, US2 : vérifications, clôture et fermeture d'un mois. */
class MonthClosingTests extends CashBookIntegrationTest {

    private static final YearMonth LAST = YearMonth.now().minusMonths(1);

    private static Map<String, Object> on(Map<String, Object> fields, YearMonth month) {
        return with(fields, "date", month.atDay(10).toString());
    }

    private TestHttpClient.Reply close(TestHttpClient browser, YearMonth month) {
        return browser.post(BASE + "/closings/" + month, "{}");
    }

    private JsonNode checks(TestHttpClient browser, YearMonth month) {
        return json(expected(browser.get(BASE + "/closings/" + month + "/checks"), HttpStatus.OK));
    }

    private JsonNode overview(TestHttpClient browser) {
        return json(expected(browser.get(BASE + "/closings"), HttpStatus.OK));
    }

    @Test
    void checksShowWhatRemainsAndTheMonthTotals() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 1000);
        assertThat(overview(admin).get("nextMonth").isNull()).isTrue();
        record(admin, on(income(cash, 500, "Don"), LAST));
        record(admin, on(expense(cash, 200, "Taxi", receipt(admin)), LAST));
        record(admin, income(cash, 70, "Don récent"));

        assertThat(overview(admin).get("nextMonth").asString()).isEqualTo(LAST.toString());
        var checks = checks(admin, LAST);
        assertThat(checks.get("pendingCount").asInt()).isEqualTo(1);
        assertThat(checks.get("expenseCount").asInt()).isEqualTo(1);
        assertThat(checks.get("missingReceipts").asInt()).isZero();
        assertThat(checks.get("cashAccounts").asInt()).isEqualTo(1);
        assertThat(checks.get("countedAccounts").asInt()).isZero();
        assertThat(checks.get("countedOn").isNull()).isTrue();
        assertThat(checks.get("duesWithoutReceipt").asInt()).isZero();
        assertThat(checks.get("income").asLong()).isGreaterThanOrEqualTo(500);
        assertThat(checks.get("expense").asLong()).isZero();
        assertThat(checks.get("balance").asLong()).isGreaterThanOrEqualTo(1500);

        expected(
                admin.post(
                        BASE + "/counts",
                        body(Map.of("accountId", cash, "countedAmount", 1570, "theoreticalBalance", 1570))),
                HttpStatus.CREATED);
        assertThat(checks(admin, LAST).get("countedAccounts").asInt()).isEqualTo(1);
        assertThat(checks(admin, LAST).get("countedOn").isNull()).isFalse();
    }

    @Test
    void closedMonthRefusesEntriesButAllowsDecisionsAndCancellation() {
        var admin = openSession("ADMIN").browser();
        var treasurer = openSession("TREASURER").browser();
        var cash = account(admin, "Espèces", "CASH", 1000);
        var donation = id(record(admin, on(income(cash, 500, "Don"), LAST)));
        var pending = id(record(treasurer, on(expense(cash, 200, "Taxi", receipt(treasurer)), LAST)));
        var toMove = id(record(treasurer, expense(cash, 30, "Eau", receipt(treasurer))));

        var closed = json(expected(close(admin, LAST), HttpStatus.CREATED));
        assertThat(closed.get("last").get("month").asString()).isEqualTo(LAST.toString());
        assertThat(closed.get("nextMonth").isNull()).isTrue();
        assertThat(auditActions()).contains("cash.month.closed");

        // Ni ajout dans le mois, ni avant, ni modification, ni déplacement vers le mois.
        for (var month : new YearMonth[] {LAST, LAST.minusMonths(3)}) {
            var refused = expected(
                    treasurer.post(BASE + "/transactions", body(on(income(cash, 5, "Tard"), month))),
                    HttpStatus.BAD_REQUEST);
            assertThat(refused.body()).contains("clôturée jusqu'à");
        }
        var edit = expense(cash, 210, "Taxi", receipt(treasurer));
        expected(treasurer.put(BASE + "/transactions/" + pending, versioned(pending, body(edit))), HttpStatus.CONFLICT);
        expected(
                treasurer.put(BASE + "/transactions/" + toMove, versioned(toMove, body(on(edit, LAST)))),
                HttpStatus.BAD_REQUEST);
        var detail = json(treasurer.get(BASE + "/transactions/" + pending));
        assertThat(detail.get("monthClosed").asBoolean()).isTrue();
        assertThat(detail.get("canEdit").asBoolean()).isFalse();

        // Une décision et une annulation restent possibles ; la contre-passation est du mois en cours.
        expected(admin.post(BASE + "/transactions/" + pending + "/validate", versioned(pending, "{}")), HttpStatus.OK);
        var cancelled = json(expected(
                admin.post(
                        BASE + "/transactions/" + donation + "/cancel",
                        versioned(donation, body(Map.of("reason", "Erreur")))),
                HttpStatus.OK));
        var reversal = json(admin.get(
                BASE + "/transactions/" + cancelled.get("reversedById").asString()));
        assertThat(YearMonth.from(java.time.LocalDate.parse(reversal.get("date").asString())))
                .isEqualTo(YearMonth.now());
    }

    @Test
    void databaseRefusesChangesInAClosedMonth() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 1000);
        var pending = id(record(admin, on(expense(cash, 200, "Taxi", receipt(admin)), LAST)));
        expected(close(admin, LAST), HttpStatus.CREATED);

        assertThatThrownBy(() -> jdbc.update("update cash_transaction set amount = 1 where id = ?", pending))
                .isInstanceOf(DataAccessException.class)
                .hasMessageContaining("clôturé");
        assertThatThrownBy(() -> jdbc.update(
                        "insert into cash_transaction (id, type, transaction_date, amount, account_id, category_id, label,"
                                + " status, created_by, created_at) select uuidv7(), 'INCOME', transaction_date, 5,"
                                + " account_id, ?, 'Direct', 'VALIDATED', created_by, now() from cash_transaction where id = ?",
                        DONATION,
                        pending))
                .isInstanceOf(DataAccessException.class)
                .hasMessageContaining("clôturé");
        assertThatThrownBy(() -> jdbc.update("delete from cash_month_closing")).isInstanceOf(DataAccessException.class);
    }

    @Test
    void monthsAreClosedInOrderOnceFinished() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 1000);
        var first = LAST.minusMonths(1);
        record(admin, on(income(cash, 500, "Don"), first));

        expected(close(admin, LAST), HttpStatus.CONFLICT);
        expected(close(admin, YearMonth.now()), HttpStatus.CONFLICT);
        expected(close(admin, first), HttpStatus.CREATED);
        expected(close(admin, first), HttpStatus.CONFLICT);
        expected(close(admin, LAST), HttpStatus.CREATED);
        expected(admin.post(BASE + "/closings/abc", "{}"), HttpStatus.BAD_REQUEST);
    }

    @Test
    void treasurerSeesTheChecksButCannotClose() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 1000);
        record(treasurer, on(income(cash, 500, "Don"), LAST));

        assertThat(overview(treasurer).get("canClose").asBoolean()).isFalse();
        checks(treasurer, LAST);
        expected(close(treasurer, LAST), HttpStatus.FORBIDDEN);
        assertThat(jdbc.queryForObject("select count(*) from cash_month_closing", Integer.class))
                .isZero();
    }

    @Test
    void onlyOneOfTwoSimultaneousClosingsSucceeds() throws Exception {
        var admin = openSession("ADMIN").browser();
        var other = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 1000);
        record(admin, on(income(cash, 500, "Don"), LAST));

        try (var pool = Executors.newFixedThreadPool(2)) {
            Callable<Integer> one = () -> close(admin, LAST).status();
            Callable<Integer> two = () -> close(other, LAST).status();
            var a = pool.submit(one);
            var b = pool.submit(two);
            assertThat(new Integer[] {a.get(), b.get()}).containsExactlyInAnyOrder(201, 409);
        }
    }

    @Test
    void entriesSentDuringTheClosingAreEitherCountedOrRefused() throws Exception {
        var admin = openSession("ADMIN").browser();
        var treasurer = openSession("TREASURER").browser();
        var cash = account(admin, "Espèces", "CASH", 1000);
        record(admin, on(income(cash, 500, "Don"), LAST));

        try (var pool = Executors.newFixedThreadPool(2)) {
            var entries = pool.submit(() -> {
                int accepted = 0;
                for (int i = 0; i < 10; i++) {
                    var entry = treasurer.post(BASE + "/transactions", body(on(income(cash, 5, "Don " + i), LAST)));
                    assertThat(entry.status()).isIn(201, 400);
                    accepted += entry.status() == 201 ? 1 : 0;
                }
                return accepted;
            });
            var closing = pool.submit(() -> close(admin, LAST).status());
            assertThat(closing.get()).isEqualTo(201);
            // Total gardé = tout ce qui a été accepté : rien n'est entré après la clôture.
            assertThat(jdbc.queryForObject("select income from cash_month_closing", Long.class))
                    .isEqualTo(500 + 5L * entries.get());
        }
    }
}
