package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US5 : transfert entre deux comptes. */
class TransferTests extends CashBookIntegrationTest {

    @Test
    void transferMovesMoneyWithoutChangingTheTotal() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 15000);
        var bank = account(treasurer, "Banque", "BANK", 2000);

        var created = record(treasurer, transfer(cash, bank, 10000));

        assertThat(created.get("status").asString()).isEqualTo("VALIDATED");
        assertThat(balance(treasurer, cash)).isEqualTo(5000);
        assertThat(balance(treasurer, bank)).isEqualTo(12000);
        assertThat(total(treasurer)).isEqualTo(17000);
    }

    @Test
    void sourceAndTargetMustDiffer() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 15000);
        expected(treasurer.post(BASE + "/transactions", body(transfer(cash, cash, 100))), HttpStatus.BAD_REQUEST);
    }

    @Test
    @DisplayName("Solde insuffisant, frais compris : le transfert est refusé (SPEC 013.5)")
    void insufficientSourceBlocksTheTransfer() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var bank = account(treasurer, "Banque", "BANK", 0);

        var refused = treasurer.post(BASE + "/transactions", body(with(transfer(cash, bank, 5000), "fee", 1)));
        expected(refused, HttpStatus.BAD_REQUEST);
        assertThat(refused.body()).contains("Solde insuffisant");
        assertThat(balance(treasurer, cash)).isEqualTo(5000);
        assertThat(balance(treasurer, bank)).isZero();
    }

    @Test
    @DisplayName("Les frais sont une dépense liée ; annuler le transfert les annule (SPEC 013.5)")
    void feeIsALinkedExpenseCancelledWithItsTransfer() {
        var admin = openSession("ADMIN").browser();
        var bankily = account(admin, "Bankily", "BANKILY", 30000);
        var cash = account(admin, "Espèces", "CASH", 0);
        jdbc.update("update cash_category set active = true where name_fr = 'Frais financiers'");

        var moved = record(admin, with(transfer(bankily, cash, 20000), "fee", 100));
        assertThat(balance(admin, bankily)).isEqualTo(10000);
        assertThat(balance(admin, cash)).isEqualTo(20000);

        var id = id(moved);
        var fee = jdbc.queryForObject("select id from cash_transaction where fee_of_id = ?", java.util.UUID.class, id);
        // Avec le seuil des tests (0), les frais attendent une validation : ils se traitent d'abord.
        expected(
                admin.post(BASE + "/transactions/" + id + "/cancel", versioned(id, "{\"reason\":\"Erreur\"}")),
                HttpStatus.CONFLICT);
        jdbc.update("update cash_transaction set status = 'VALIDATED' where id = ?", fee);
        assertThat(balance(admin, bankily)).isEqualTo(9900);
        expected(
                admin.post(BASE + "/transactions/" + id + "/cancel", versioned(id, "{\"reason\":\"Erreur\"}")),
                HttpStatus.OK);
        assertThat(balance(admin, bankily)).isEqualTo(30000);
        assertThat(balance(admin, cash)).isZero();
    }

    @Test
    @DisplayName("Le libellé d'un transfert est obligatoire (SPEC 013.5)")
    void transferNeedsALabel() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var bank = account(treasurer, "Banque", "BANK", 0);
        expected(
                treasurer.post(BASE + "/transactions", body(with(transfer(cash, bank, 100), "label", " "))),
                HttpStatus.BAD_REQUEST);
    }

    @Test
    void inactiveAccountCannotReceiveATransfer() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var bank = account(treasurer, "Banque", "BANK", 0);
        treasurer.patch(BASE + "/accounts/" + bank, "{\"active\":false}");
        expected(treasurer.post(BASE + "/transactions", body(transfer(cash, bank, 100))), HttpStatus.BAD_REQUEST);
    }
}
