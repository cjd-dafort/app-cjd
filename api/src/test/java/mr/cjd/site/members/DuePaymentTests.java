package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 014, US3 (T026) : paiement, recette en caisse, excédent, annulation. */
class DuePaymentTests extends MembersIntegrationTest {

    @Test
    void fullPaymentCreatesDueIncomeAndRaisesBalance() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        var account = account(admin, "Caisse paiement", "CASH", 1000);
        var id = member(admin, "Aminetou");
        var recorded = json(expected(pay(admin, id, currentYear(), payment(account, 500)), HttpStatus.CREATED));
        var transaction = recorded.get(0).get("cashTransactionId").asString();
        assertThat(jdbc.queryForObject(
                        "select category_id::text from cash_transaction where id = ?::uuid", String.class, transaction))
                .isEqualTo(DUE.toString());
        assertThat(balance(admin, account)).isEqualTo(1500);
        assertThat(lineOf(overview(admin, currentYear()), id).get("status").asString())
                .isEqualTo("UP_TO_DATE");
        assertThat(auditActions()).contains("due.payment.recorded", "cash.transaction.created");
    }

    @Test
    void partialPaymentsAddUp() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        var account = account(treasurer, "Caisse partiel", "CASH", 0);
        var id = member(treasurer, "Mohamed");
        expected(pay(treasurer, id, currentYear(), payment(account, 200)), HttpStatus.CREATED);
        var line = lineOf(overview(treasurer, currentYear()), id);
        assertThat(line.get("status").asString()).isEqualTo("PARTIAL");
        assertThat(line.get("remaining").asLong()).isEqualTo(300);
        expected(pay(treasurer, id, currentYear(), payment(account, 300)), HttpStatus.CREATED);
        assertThat(lineOf(overview(treasurer, currentYear()), id).get("status").asString())
                .isEqualTo("UP_TO_DATE");
    }

    @Test
    void twoMembersPayingTheSameAmountTheSameDayAreNotBlocked() {
        var treasurer = openSession("TREASURER").browser();
        var account = account(treasurer, "Caisse doublon", "CASH", 0);
        expected(pay(treasurer, member(treasurer, "Un"), currentYear(), payment(account, 500)), HttpStatus.CREATED);
        expected(pay(treasurer, member(treasurer, "Deux"), currentYear(), payment(account, 500)), HttpStatus.CREATED);
        assertThat(dueIncomes()).isEqualTo(1000);
    }

    @Test
    void overpaymentAsksThenCarriesForwardOrKeeps() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        var account = account(admin, "Caisse excédent", "CASH", 0);
        var id = member(admin, "Zeinebou");
        var warning = json(expected(pay(admin, id, currentYear(), payment(account, 800)), HttpStatus.CONFLICT));
        assertThat(warning.get("code").asString()).isEqualTo("OVERPAYMENT");
        assertThat(warning.get("remaining").asLong()).isEqualTo(500);
        assertThat(dueIncomes()).isZero();

        var carried = json(expected(
                pay(admin, id, currentYear(), with(payment(account, 800), "overpayment", "CARRY_FORWARD")),
                HttpStatus.CREATED));
        assertThat(carried.size()).isEqualTo(2);
        assertThat(lineOf(overview(admin, currentYear()), id).get("paid").asLong())
                .isEqualTo(500);
        // L'exercice suivant n'a pas de barème : le report est accepté, montant à confirmer.
        var next = lineOf(overview(admin, currentYear() + 1), id);
        assertThat(next.get("paid").asLong()).isEqualTo(300);
        assertThat(next.get("status").asString()).isEqualTo("UNKNOWN_AMOUNT");

        var other = member(admin, "Cheikh");
        var kept = json(expected(
                pay(admin, other, currentYear(), with(payment(account, 700), "overpayment", "KEEP")),
                HttpStatus.CREATED));
        assertThat(kept.size()).isEqualTo(1);
        assertThat(lineOf(overview(admin, currentYear()), other).get("status").asString())
                .isEqualTo("UP_TO_DATE");
    }

    @Test
    void adminCancelsPaymentWithReversalAndStatusIsRecomputed() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        var account = account(admin, "Caisse annulation", "CASH", 0);
        var id = member(admin, "Vatma");
        var recorded = json(expected(pay(admin, id, currentYear(), payment(account, 500)), HttpStatus.CREATED));
        var paymentId = recorded.get(0).get("id").asString();
        expected(admin.post(DUES + "/payments/" + paymentId + "/cancel", body(Map.of())), HttpStatus.BAD_REQUEST);
        expected(
                admin.post(DUES + "/payments/" + paymentId + "/cancel", body(Map.of("reason", "Erreur de membre"))),
                HttpStatus.NO_CONTENT);
        assertThat(lineOf(overview(admin, currentYear()), id).get("status").asString())
                .isEqualTo("TO_PAY");
        assertThat(balance(admin, account)).isZero();
        assertThat(dueIncomes()).isZero();
        expected(
                admin.post(DUES + "/payments/" + paymentId + "/cancel", body(Map.of("reason", "encore"))),
                HttpStatus.CONFLICT);
    }

    @Test
    void invalidPaymentsAreRefusedAndLeaveNoTrace() {
        var treasurer = openSession("TREASURER").browser();
        var account = account(treasurer, "Caisse invalide", "CASH", 0);
        var id = member(treasurer, "Yacoub");
        expected(pay(treasurer, id, currentYear(), payment(account, 0)), HttpStatus.BAD_REQUEST);
        expected(pay(treasurer, id, currentYear(), payment(UUID.randomUUID(), 100)), HttpStatus.BAD_REQUEST);
        expected(
                pay(treasurer, id, currentYear(), with(payment(account, 100), "paidOn", "2999-01-01")),
                HttpStatus.BAD_REQUEST);
        expected(pay(treasurer, UUID.randomUUID(), currentYear(), payment(account, 100)), HttpStatus.NOT_FOUND);
        assertThat(jdbc.queryForObject("select count(*) from due_payment", Long.class))
                .isZero();
        assertThat(dueIncomes()).isZero();
    }
}
