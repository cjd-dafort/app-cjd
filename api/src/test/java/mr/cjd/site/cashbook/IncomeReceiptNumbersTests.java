package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.ArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.IntStream;
import mr.cjd.site.cashbook.api.IncomeReceiptNumbers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.support.TransactionTemplate;

/** SPEC 022, FR-009, SC-006 (T024) : série continue par exercice, sans trou ni doublon. */
class IncomeReceiptNumbersTests extends CashBookIntegrationTest {

    @Autowired
    private IncomeReceiptNumbers numbers;

    @Autowired
    private TransactionTemplate transaction;

    @BeforeEach
    void emptyCounter() {
        jdbc.update("delete from income_receipt_counter");
    }

    private int next(int year) {
        return transaction.execute(status -> numbers.next(year));
    }

    @Test
    void eachYearHasItsOwnContinuousSeries() {
        assertThat(next(2026)).isEqualTo(1);
        assertThat(next(2026)).isEqualTo(2);
        assertThat(next(2027)).isEqualTo(1);
        assertThat(next(2026)).isEqualTo(3);
    }

    @Test
    void aFailedTransactionLeavesNoGap() {
        assertThat(next(2026)).isEqualTo(1);
        assertThatThrownBy(() -> transaction.execute(status -> {
                    numbers.next(2026);
                    throw new IllegalStateException("échec après l'attribution");
                }))
                .isInstanceOf(IllegalStateException.class);
        assertThat(next(2026)).isEqualTo(2);
    }

    @Test
    void aTransactionIsRequired() {
        assertThatThrownBy(() -> numbers.next(2026)).isInstanceOf(IllegalTransactionStateException.class);
    }

    @Test
    void twentySimultaneousCallsGetTwentyNumbers() throws Exception {
        var start = new CountDownLatch(1);
        var results = new ArrayList<Future<Integer>>();
        try (var pool = Executors.newFixedThreadPool(20)) {
            for (int i = 0; i < 20; i++) {
                results.add(pool.submit(() -> {
                    start.await();
                    return next(2026);
                }));
            }
            start.countDown();
            var all = new ArrayList<Integer>();
            for (var result : results) {
                all.add(result.get());
            }
            assertThat(all)
                    .containsExactlyInAnyOrderElementsOf(
                            IntStream.rangeClosed(1, 20).boxed().toList());
        }
    }
}
