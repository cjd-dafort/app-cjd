package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.stream.IntStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 011.2, SC-002 : 5 000 opérations, une recherche triée répond en moins de 500 ms. */
class TransactionListPerformanceTests extends CashBookIntegrationTest {

    @Test
    @DisplayName("Médiane de 9 recherches triées < 500 ms")
    void searchStaysFast() {
        var treasurer = openSession("TREASURER");
        var cash = account(treasurer.browser(), "Coffre", "CASH", 0);
        manyIncomes(cash, treasurer.id(), 5_000);
        var path = BASE + "/transactions?q=eleve%2049&sort=LABEL,asc&size=10&page=";
        expected(treasurer.browser().get(path + 0), HttpStatus.OK);

        var times = IntStream.range(0, 9)
                .mapToLong(page -> {
                    long start = System.nanoTime();
                    expected(treasurer.browser().get(path + page), HttpStatus.OK);
                    return (System.nanoTime() - start) / 1_000_000;
                })
                .sorted()
                .toArray();
        assertThat(times[4]).as("médiane en ms").isLessThan(500);
    }
}
