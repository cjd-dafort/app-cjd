package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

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
    void negativeSourceAsksForConfirmation() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var bank = account(treasurer, "Banque", "BANK", 0);

        var warned = treasurer.post(BASE + "/transactions", body(transfer(cash, bank, 10000)));
        expected(warned, HttpStatus.CONFLICT);
        assertThat(json(warned).get("warnings").get(0).get("code").asString()).isEqualTo("NEGATIVE_BALANCE");
        assertThat(balance(treasurer, cash)).isEqualTo(5000);

        record(treasurer, with(transfer(cash, bank, 10000), "confirmedWarnings", new String[] {"NEGATIVE_BALANCE"}));
        assertThat(balance(treasurer, cash)).isEqualTo(-5000);
        assertThat(total(treasurer)).isEqualTo(5000);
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
