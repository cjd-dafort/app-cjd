package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.TestPropertySource;

/** Seuil de validation, solde insuffisant et annulation d'un refus (SPEC 035 : 013.7, 013.8). */
@TestPropertySource(properties = "cjd.cashbook.validation-threshold=5000")
class ValidationThresholdTests extends CashBookIntegrationTest {

    @Test
    @DisplayName("À 5 000 la dépense est enregistrée, à 5 001 elle attend une validation")
    void onlyAboveTheThresholdWaits() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 20000);

        var under = record(treasurer, expense(cash, 5000, "Craies", receipt(treasurer)));
        var over = record(treasurer, expense(cash, 5001, "Livres", receipt(treasurer)));

        assertThat(under.get("status").asString()).isEqualTo("VALIDATED");
        assertThat(over.get("status").asString()).isEqualTo("PENDING");
        assertThat(balance(treasurer, cash)).isEqualTo(15000);
        assertThat(json(treasurer.get(BASE + "/accounts"))
                        .get("validationThreshold")
                        .asLong())
                .isEqualTo(5000);
    }

    @Test
    @DisplayName("Solde insuffisant : la dépense est refusée à la saisie")
    void insufficientBalanceBlocksAnExpense() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 100);

        var refused = treasurer.post(BASE + "/transactions", body(expense(cash, 101, "Craies", receipt(treasurer))));

        expected(refused, HttpStatus.BAD_REQUEST);
        assertThat(refused.body()).contains("Solde insuffisant");
    }

    @Test
    @DisplayName("Un refus s'annule par son auteur ; le trésorier reçoit 403, un visiteur 401")
    void rejectionCanBeUndoneByItsAuthorOnly() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Espèces", "CASH", 20000);
        var pending = id(record(treasurer, expense(cash, 8000, "Livres", receipt(treasurer))));
        var path = BASE + "/transactions/" + pending;
        expected(
                admin.post(path + "/reject", versioned(pending, "{\"reason\":\"Montant à corriger\"}")), HttpStatus.OK);

        expected(treasurer.post(path + "/undo-rejection", versioned(pending, "{}")), HttpStatus.FORBIDDEN);
        var anonymous = browser();
        anonymous.get("/api/auth/csrf");
        expected(anonymous.post(path + "/undo-rejection", "{}"), HttpStatus.UNAUTHORIZED);
        var restored = json(expected(admin.post(path + "/undo-rejection", versioned(pending, "{}")), HttpStatus.OK));

        assertThat(restored.get("status").asString()).isEqualTo("PENDING");
        assertThat(restored.get("rejectReason").isNull()).isTrue();
    }

    @Test
    @DisplayName("Refusée puis resoumise sous le seuil, la dépense repasse en validation")
    void aRefusedExpenseAlwaysWaitsAgain() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Espèces", "CASH", 20000);
        var receipt = receipt(treasurer);
        var pending = id(record(treasurer, expense(cash, 8000, "Livres", receipt)));
        var path = BASE + "/transactions/" + pending;
        expected(
                admin.post(path + "/reject", versioned(pending, "{\"reason\":\"Montant à corriger\"}")), HttpStatus.OK);

        var lowered = body(expense(cash, 4000, "Livres", receipt));
        var resubmitted = json(expected(treasurer.put(path, versioned(pending, lowered)), HttpStatus.OK));

        assertThat(resubmitted.get("status").asString()).isEqualTo("PENDING");
    }
}
