package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;

/** SPEC 011.3, US3 : annulation d'une validation dans les secondes qui suivent (FR-003, FR-008). */
class ValidationUndoTests extends CashBookIntegrationTest {

    private static final String BULK = BASE + "/transactions/bulk-validation";

    private static String path(UUID id, String action) {
        return BASE + "/transactions/" + id + "/" + action;
    }

    private TestHttpClient.Reply decide(TestHttpClient browser, UUID id, String action) {
        return browser.post(path(id, action), versioned(id, "{}"));
    }

    private String status(UUID id) {
        return jdbc.queryForObject("select status from cash_transaction where id = ?", String.class, id);
    }

    /** Vieillit la décision sans attendre : la garde interdit toute autre écriture sur une ligne validée. */
    private void decidedSecondsAgo(UUID id, int seconds) {
        jdbc.execute("alter table cash_transaction disable trigger cash_transaction_guard");
        try {
            jdbc.update(
                    "update cash_transaction set decided_at = decided_at - make_interval(secs => ?) where id = ?",
                    seconds,
                    id);
        } finally {
            jdbc.execute("alter table cash_transaction enable trigger cash_transaction_guard");
        }
    }

    @Test
    @DisplayName("La dépense revient à valider, le solde aussi, et le journal garde les deux gestes")
    void undoneExpenseIsPendingAgain() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Coffre", "CASH", 10000);
        var books = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt(treasurer))));
        expected(decide(admin, books, "validate"), HttpStatus.OK);
        assertThat(balance(admin, cash)).isEqualTo(8500);

        var detail = json(expected(decide(admin, books, "undo-validation"), HttpStatus.OK));

        assertThat(detail.get("status").asString()).isEqualTo("PENDING");
        assertThat(detail.get("canDecide").asBoolean()).isTrue();
        assertThat(balance(admin, cash)).isEqualTo(10000);
        assertThat(auditActions())
                .containsSubsequence("cash.transaction.validated", "cash.transaction.validation_undone");
        expected(decide(admin, books, "validate"), HttpStatus.OK);
    }

    @Test
    void refusedForSomeoneElseLateOrNotValidated() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var other = openSession("ADMIN").browser();
        var cash = account(treasurer, "Coffre", "CASH", 10000);
        var books = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt(treasurer))));
        expected(decide(admin, books, "undo-validation"), HttpStatus.CONFLICT);
        expected(decide(admin, books, "validate"), HttpStatus.OK);

        expected(decide(other, books, "undo-validation"), HttpStatus.FORBIDDEN);
        expected(admin.post(path(books, "undo-validation"), "{\"version\":0}"), HttpStatus.CONFLICT);
        decidedSecondsAgo(books, 14);
        expected(decide(admin, books, "undo-validation"), HttpStatus.CONFLICT);
        assertThat(status(books)).isEqualTo("VALIDATED");
    }

    @Test
    @DisplayName("Une recette, validée d'office, n'a pas de validation à annuler")
    void incomeCannotBeSentBackToPending() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Coffre", "CASH", 1000);
        var gift = id(record(admin, income(cash, 100, "Don")));

        expected(decide(admin, gift, "undo-validation"), HttpStatus.CONFLICT);
        assertThatThrownBy(() -> jdbc.update("update cash_transaction set status = 'PENDING' where id = ?", gift))
                .isInstanceOf(DataAccessException.class);
    }

    @Test
    @DisplayName("La base refuse de rouvrir une validation ancienne, ou de changer autre chose en la rouvrant")
    void databaseGuardOnlyAllowsAFreshUntouchedUndo() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Coffre", "CASH", 10000);
        var books = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt(treasurer))));
        expected(decide(admin, books, "validate"), HttpStatus.OK);
        var reopen = "update cash_transaction set status = 'PENDING', decided_by = null, decided_at = null";

        for (var change : List.of(", amount = 1", ", count_gap = true")) {
            assertThatThrownBy(() -> jdbc.update(reopen + change + " where id = ?", books))
                    .isInstanceOf(DataAccessException.class);
        }
        decidedSecondsAgo(books, 90);
        assertThatThrownBy(() -> jdbc.update(reopen + " where id = ?", books)).isInstanceOf(DataAccessException.class);
        assertThat(status(books)).isEqualTo("VALIDATED");
    }

    @Test
    @DisplayName("Un écart de caisse validé peut revenir en attente, sauf si un autre écart attend déjà")
    void countGapUndoKeepsASinglePendingGap() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Coffre", "CASH", 10000);
        var gap = countGap(treasurer, cash, 9900, 10000);
        expected(decide(admin, gap, "validate"), HttpStatus.OK);
        expected(decide(admin, gap, "undo-validation"), HttpStatus.OK);
        assertThat(status(gap)).isEqualTo("PENDING");

        expected(decide(admin, gap, "validate"), HttpStatus.OK);
        countGap(treasurer, cash, 9800, 9900);
        expected(decide(admin, gap, "undo-validation"), HttpStatus.CONFLICT);
        assertThat(status(gap)).isEqualTo("VALIDATED");
    }

    private UUID countGap(TestHttpClient browser, UUID account, long counted, long seen) {
        expected(
                browser.post(
                        BASE + "/counts",
                        body(Map.of("accountId", account, "countedAmount", counted, "theoreticalBalance", seen))),
                HttpStatus.CREATED);
        return jdbc.queryForObject(
                "select id from cash_transaction where count_gap and status = 'PENDING'", UUID.class);
    }

    @Test
    void closedMonthRefusesTheUndo() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 1000);
        var last = YearMonth.now().minusMonths(1);
        var taxi = id(record(
                treasurer,
                with(
                        expense(cash, 200, "Taxi", receipt(treasurer)),
                        "date",
                        last.atDay(10).toString())));
        expected(admin.post(BASE + "/closings/" + last, "{}"), HttpStatus.CREATED);
        expected(decide(admin, taxi, "validate"), HttpStatus.OK);

        expected(decide(admin, taxi, "undo-validation"), HttpStatus.CONFLICT);
        assertThat(status(taxi)).isEqualTo("VALIDATED");
    }

    @Test
    @DisplayName("La validation groupée s'annule en entier, ou pas du tout")
    void bulkUndoIsAllOrNothing() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Coffre", "CASH", 10000);
        var first = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt(treasurer))));
        var second = id(record(treasurer, expense(cash, 500, "Taxi", receipt(treasurer))));
        var preview = json(expected(
                admin.post(BULK + "/preview", body(Map.of("ids", List.of(first, second)))), HttpStatus.OK));
        var done = json(expected(admin.post(BULK, "{\"items\":" + preview.get("items") + "}"), HttpStatus.OK));
        var items = "{\"items\":" + done.get("items") + "}";
        assertThat(done.get("items")).hasSize(2);

        decidedSecondsAgo(second, 14);
        expected(admin.post(BULK + "/undo", items), HttpStatus.CONFLICT);
        assertThat(List.of(status(first), status(second))).containsExactly("VALIDATED", "VALIDATED");

        decidedSecondsAgo(second, -14);
        var undone = json(expected(admin.post(BULK + "/undo", items), HttpStatus.OK));
        assertThat(undone.get("undone").asInt()).isEqualTo(2);
        assertThat(List.of(status(first), status(second))).containsExactly("PENDING", "PENDING");
        assertThat(balance(admin, cash)).isEqualTo(10000);
    }

    @Test
    void reservedToAdministrators() {
        var id = UUID.randomUUID();
        var anonymous = browser();
        var treasurer = openSession("TREASURER").browser();
        var editor = openSession("EDITOR").browser();

        for (var route : List.of(path(id, "undo-validation"), BULK + "/undo")) {
            expected(anonymous.post(route, "{}"), HttpStatus.UNAUTHORIZED);
            expected(treasurer.post(route, "{}"), HttpStatus.FORBIDDEN);
            expected(editor.post(route, "{}"), HttpStatus.FORBIDDEN);
        }
    }
}
