package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;

/** SC-004 : même par SQL direct, une opération validée ne se modifie ni ne se supprime (déclencheur de V013). */
class CashImmutabilityTests extends CashBookIntegrationTest {

    @Test
    void validatedTransactionResistsDirectSql() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 1_000_000);
        var donation = id(record(admin, income(cash, 2000, "Don")));

        assertThatThrownBy(() -> jdbc.update("update cash_transaction set amount = 1 where id = ?", donation))
                .isInstanceOf(DataAccessException.class)
                .hasMessageContaining("ne se modifie pas");
        assertThatThrownBy(() -> jdbc.update("update cash_transaction set status = 'PENDING' where id = ?", donation))
                .isInstanceOf(DataAccessException.class);
        assertThatThrownBy(() -> jdbc.update("delete from cash_transaction where id = ?", donation))
                .isInstanceOf(DataAccessException.class)
                .hasMessageContaining("ne se supprime jamais");
        assertThat(balance(admin, cash)).isEqualTo(1_002_000);
    }

    @Test
    void cancelledTransactionIsFrozenToo() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 1_000_000);
        var donation = id(record(admin, income(cash, 2000, "Don")));
        admin.post(
                BASE + "/transactions/" + donation + "/cancel", versioned(donation, body(Map.of("reason", "Erreur"))));

        assertThatThrownBy(() -> jdbc.update(
                        "update cash_transaction set status = 'VALIDATED', cancelled_by = null, cancelled_at = null,"
                                + " cancel_reason = null where id = ?",
                        donation))
                .isInstanceOf(DataAccessException.class);
        assertThatThrownBy(
                        () -> jdbc.update("update cash_transaction set cancel_reason = 'autre' where id = ?", donation))
                .isInstanceOf(DataAccessException.class);
    }

    @Test
    void pendingExpenseCanStillChangeButNeverBeDeleted() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 1_000_000);
        UUID expense = id(record(treasurer, expense(cash, 100, "Taxi", receipt(treasurer))));

        assertThat(jdbc.update("update cash_transaction set label = 'Taxi aller' where id = ?", expense))
                .isEqualTo(1);
        assertThatThrownBy(() -> jdbc.update("delete from cash_transaction where id = ?", expense))
                .isInstanceOf(DataAccessException.class);
    }
}
