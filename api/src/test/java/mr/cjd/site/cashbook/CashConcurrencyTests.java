package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;

/** Edge case : deux administrateurs valident la même dépense en même temps ; une seule validation est prise en compte. */
class CashConcurrencyTests extends CashBookIntegrationTest {

    @Test
    void twoSimultaneousValidationsKeepOnlyOne() throws Exception {
        var treasurer = openSession("TREASURER").browser();
        var first = openSession("ADMIN").browser();
        var second = openSession("ADMIN").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var expense = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt(treasurer))));

        var start = new CountDownLatch(1);
        var results = new ArrayList<Future<Integer>>();
        try (var pool = Executors.newFixedThreadPool(2)) {
            for (var admin : new mr.cjd.site.auth.TestHttpClient[] {first, second}) {
                results.add(pool.submit(() -> {
                    start.await();
                    return admin.post(BASE + "/transactions/" + expense + "/validate", versioned(expense, "{}"))
                            .status();
                }));
            }
            start.countDown();
            var statuses = new ArrayList<Integer>();
            for (var result : results) {
                statuses.add(result.get());
            }
            assertThat(statuses).containsExactlyInAnyOrder(200, 409);
        }
        assertThat(balance(treasurer, cash)).isEqualTo(3500);
        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where action = 'cash.transaction.validated'", Integer.class))
                .isEqualTo(1);
    }
}
