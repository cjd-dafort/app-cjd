package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US1 : comptes de trésorerie, soldes, rappel des numéros, désactivation, suppression ; FR-016. */
class CashAccountTests extends CashBookIntegrationTest {

    @Test
    void createdAccountShowsItsOpeningBalanceAndTheTotal() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        account(treasurer, "Banque", "BANK", 2000);

        assertThat(balance(treasurer, cash)).isEqualTo(5000);
        assertThat(total(treasurer)).isEqualTo(7000);
        assertThat(auditActions()).contains("cash.account.created");
    }

    @Test
    void bankilyAccountRecallsTheNumberOfTheSettings() {
        jdbc.update("update setting set value = '+22236000000' where key = 'donation_bankily'");
        var treasurer = openSession("TREASURER").browser();
        account(treasurer, "Bankily", "BANKILY", 0);
        account(treasurer, "Masrvi", "MASRVI", 0);

        var accounts = json(treasurer.get(BASE + "/accounts")).get("accounts");
        assertThat(accounts.get(0).get("settingsNumber").asString()).isEqualTo("+22236000000");
        assertThat(accounts.get(1).get("settingsNumber").isNull()).isTrue();
    }

    @Test
    void accountWithTransactionsIsDeactivatedNotDeleted() {
        var treasurer = openSession("TREASURER").browser();
        var used = account(treasurer, "Espèces", "CASH", 0);
        var unused = account(treasurer, "Vide", "BANK", 0);
        record(treasurer, income(used, 2000, "Don"));
        long totalBefore = total(treasurer);

        expected(treasurer.call("DELETE", BASE + "/accounts/" + used, ""), HttpStatus.CONFLICT);
        expected(treasurer.call("DELETE", BASE + "/accounts/" + unused, ""), HttpStatus.NO_CONTENT);
        var patched = json(expected(treasurer.patch(BASE + "/accounts/" + used, "{\"active\":false}"), HttpStatus.OK));
        assertThat(patched.get("active").asBoolean()).isFalse();
        assertThat(patched.get("balance").asLong()).isEqualTo(2000);
        // Clarification du 2026-12-02 : le solde total ne compte que les comptes actifs ; la carte garde son solde.
        assertThat(total(treasurer)).isEqualTo(totalBefore - 2000);

        // un compte désactivé ne reçoit plus de saisie
        expected(treasurer.post(BASE + "/transactions", body(income(used, 100, "Don"))), HttpStatus.BAD_REQUEST);
    }

    @Test
    void openingBalanceIsFrozenOnceTheAccountHasTransactions() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 1000);
        expected(treasurer.patch(BASE + "/accounts/" + cash, "{\"openingBalance\":1500}"), HttpStatus.OK);
        record(treasurer, income(cash, 500, "Don"));

        expected(treasurer.patch(BASE + "/accounts/" + cash, "{\"openingBalance\":3000}"), HttpStatus.CONFLICT);
        assertThat(balance(treasurer, cash)).isEqualTo(2000);
    }

    @Test
    void nameMustBeUniqueAndOpeningBalancePositive() {
        var treasurer = openSession("TREASURER").browser();
        account(treasurer, "Espèces", "CASH", 0);
        expected(
                treasurer.post(
                        BASE + "/accounts", body(Map.of("name", " espèces ", "type", "CASH", "openingBalance", 0))),
                HttpStatus.CONFLICT);
        expected(
                treasurer.post(BASE + "/accounts", body(Map.of("name", "Autre", "type", "CASH", "openingBalance", -1))),
                HttpStatus.BAD_REQUEST);
    }

    @Test
    void journalCitesEveryChangedFieldInOneActivity() {
        var admin = openSession("ADMIN").browser();
        var id = account(admin, "Espèces", "CASH", 5000);
        expected(
                admin.patch(BASE + "/accounts/" + id, "{\"name\":\"Caisse\",\"openingBalance\":8500,\"active\":false}"),
                HttpStatus.OK);
        expected(admin.patch(BASE + "/accounts/" + id, "{\"active\":true}"), HttpStatus.OK);

        assertThat(journal("cash.account.created")).containsExactly("Espèces · 5 000 MRU");
        assertThat(journal("cash.account.deactivated"))
                .containsExactly("Caisse | nom : Espèces → Caisse ; solde d'ouverture : 5 000 MRU → 8 500 MRU"
                        + " ; statut : actif → désactivé");
        assertThat(journal("cash.account.activated")).containsExactly("Caisse | statut : désactivé → actif");
        assertThat(journal("cash.account.updated")).isEmpty();
    }
}
