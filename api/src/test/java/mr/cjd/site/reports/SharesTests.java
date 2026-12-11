package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Random;
import mr.cjd.site.reports.domain.Shares;
import org.junit.jupiter.api.Test;

/** R-05 : pourcentages entiers au plus fort reste, somme exacte de 100. */
class SharesTests {

    @Test
    void largestRemainderMatchesTheMockup() {
        assertThat(Shares.of(List.of(412_000L, 250_000L, 96_000L, 12_000L))).containsExactly(54, 32, 12, 2);
    }

    @Test
    void sumIsAlways100AndTinySharesMayBeZero() {
        assertThat(Shares.of(List.of(1L, 1L, 1L))).containsExactly(34, 33, 33);
        assertThat(Shares.of(List.of(100_000L, 10L))).containsExactly(100, 0);
        var random = new Random(15);
        for (int run = 0; run < 200; run++) {
            var amounts =
                    random.longs(1 + random.nextInt(10), 1, 1_000_000).boxed().toList();
            assertThat(Shares.of(amounts).stream().mapToInt(Integer::intValue).sum())
                    .isEqualTo(100);
        }
    }

    @Test
    void nothingToShare() {
        assertThat(Shares.of(List.of())).isEmpty();
        assertThat(Shares.of(List.of(0L, 0L))).containsExactly(0, 0);
    }
}
