package mr.cjd.site.members.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;
import org.junit.jupiter.api.Test;

class DueSummaryTests {

    private static String summary(DueStatus status, long remainingDue, List<Integer> dueMonths) {
        var line = mock(DueService.Line.class);
        when(line.status()).thenReturn(status);
        when(line.remainingDue()).thenReturn(remainingDue);
        when(line.dueMonths()).thenReturn(dueMonths);
        return MemberDirectoryService.dueSummary(line);
    }

    @Test
    void lateNamesTheMonths() {
        assertThat(summary(DueStatus.LATE, 1000, List.of(0, 1))).isEqualTo("En retard · doit sept. et oct.");
        assertThat(summary(DueStatus.LATE, 1500, List.of(0, 1, 2))).isEqualTo("En retard · doit sept., oct. et nov.");
    }

    @Test
    void partialGivesTheRemainder() {
        assertThat(summary(DueStatus.PARTIAL, 200, List.of(1))).isEqualTo("Partiel · reste 200 MRU sur oct.");
    }

    @Test
    void withoutMonthsTheAmountIsShown() {
        assertThat(summary(DueStatus.LATE, 500, List.of())).isEqualTo("En retard · doit 500 MRU");
    }
}
