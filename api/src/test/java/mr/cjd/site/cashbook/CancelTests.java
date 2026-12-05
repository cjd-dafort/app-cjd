package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US7 : corriger sans rien effacer ; FR-006, FR-015, SC-004 (par l'API). */
class CancelTests extends CashBookIntegrationTest {

    @Test
    void cancellingCreatesALinkedReversalAndRestoresTheBalance() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 1000);
        var donation = id(record(admin, income(cash, 2000, "Don saisi deux fois")));
        assertThat(balance(admin, cash)).isEqualTo(3000);

        expected(
                admin.post(BASE + "/transactions/" + donation + "/cancel", versioned(donation, "{\"reason\":\"\"}")),
                HttpStatus.BAD_REQUEST);
        var cancelled = json(expected(
                admin.post(
                        BASE + "/transactions/" + donation + "/cancel",
                        versioned(donation, body(Map.of("reason", "Doublon")))),
                HttpStatus.OK));

        assertThat(cancelled.get("status").asString()).isEqualTo("CANCELLED");
        assertThat(cancelled.get("cancelReason").asString()).isEqualTo("Doublon");
        var reversal = cancelled.get("reversedById").asString();
        var reversalDetail = json(admin.get(BASE + "/transactions/" + reversal));
        assertThat(reversalDetail.get("reversalOfId").asString()).isEqualTo(donation.toString());
        assertThat(reversalDetail.get("signedAmount").asLong()).isEqualTo(-2000);
        assertThat(balance(admin, cash)).isEqualTo(1000);
        assertThat(json(admin.get(BASE + "/transactions")).get("items")).hasSize(2);
        // la contre-passation ne s'annule pas, l'originale non plus une seconde fois
        expected(
                admin.post(BASE + "/transactions/" + reversal + "/cancel", versioned(reversal, "{\"reason\":\"x\"}")),
                HttpStatus.CONFLICT);
        expected(
                admin.post(BASE + "/transactions/" + donation + "/cancel", versioned(donation, "{\"reason\":\"x\"}")),
                HttpStatus.CONFLICT);
        assertThat(auditActions()).contains("cash.transaction.cancelled");
    }

    @Test
    void validatedTransactionCannotBeEditedNorDeleted() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        var donation = id(record(admin, income(cash, 2000, "Don")));

        expected(
                admin.put(BASE + "/transactions/" + donation, versioned(donation, body(income(cash, 9000, "Don")))),
                HttpStatus.CONFLICT);
        expected(admin.call("DELETE", BASE + "/transactions/" + donation, ""), HttpStatus.METHOD_NOT_ALLOWED);
        assertThat(balance(admin, cash)).isEqualTo(2000);
    }

    @Test
    void pendingExpenseCannotBeCancelledButOnlyEdited() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var expense = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt(treasurer))));
        expected(
                admin.post(BASE + "/transactions/" + expense + "/cancel", versioned(expense, "{\"reason\":\"x\"}")),
                HttpStatus.CONFLICT);
    }

    @Test
    void rejectedExpenseEditedByItsAuthorGoesBackToPending() {
        var treasurer = openSession("TREASURER").browser();
        var other = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var receipt = receipt(treasurer);
        var expense = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt)));
        admin.post(
                BASE + "/transactions/" + expense + "/reject",
                versioned(expense, "{\"reason\":\"Quantité manquante\"}"));

        expected(
                other.put(
                        BASE + "/transactions/" + expense,
                        versioned(expense, body(expense(cash, 1400, "Cahiers (20)", receipt)))),
                HttpStatus.FORBIDDEN);
        var edited = json(expected(
                treasurer.put(
                        BASE + "/transactions/" + expense,
                        versioned(expense, body(expense(cash, 1400, "Cahiers (20)", receipt)))),
                HttpStatus.OK));

        assertThat(edited.get("status").asString()).isEqualTo("PENDING");
        assertThat(edited.get("amount").asLong()).isEqualTo(1400);
        assertThat(edited.get("rejectReason").isNull()).isTrue();
    }

    @Test
    void treasurerCannotCancel() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 0);
        var donation = id(record(treasurer, income(cash, 2000, "Don")));
        expected(
                treasurer.post(
                        BASE + "/transactions/" + donation + "/cancel", versioned(donation, "{\"reason\":\"x\"}")),
                HttpStatus.FORBIDDEN);
    }
}
