package mr.cjd.site.members.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/**
 * SPEC 014, FR-005 : grille d'un exercice en cours, horloge fixe. Exercice 2026-2027, mensualité 500 MRU, délai de grâce
 * 30 jours : au 15 novembre 2026, septembre (échu le 1er octobre) et octobre (échu le 31 octobre) sont échus, novembre
 * ne l'est pas.
 */
class DueLineTests {

    private static final ZoneId ZONE = ZoneId.of("Africa/Nouakchott");

    private static DueService at(String date) {
        var clock = Clock.fixed(LocalDate.parse(date).atStartOfDay(ZONE).toInstant(), ZONE);
        return new DueService(null, null, null, null, null, null, clock);
    }

    private static DueScale scale(long monthly, int graceDays) {
        var scale = new DueScale(2026);
        scale.set(monthly, graceDays, UUID.randomUUID(), Instant.now());
        return scale;
    }

    private static Member member() {
        return Member.create(
                new Member.Fields("Aminetou", "22334455", null, LocalDate.parse("2026-09-01"), null, null),
                UUID.randomUUID(),
                Instant.now());
    }

    @Test
    void midYearPartialPaymentMixesEveryMonthState() {
        var line = at("2026-11-15").line(member(), null, 750, scale(500, 30));
        assertThat(line.months().subList(0, 4))
                .containsExactly(MonthState.PAID, MonthState.PARTIAL, MonthState.UPCOMING, MonthState.UPCOMING);
        assertThat(line.expectedToDate()).isEqualTo(1000);
        assertThat(line.remainingDue()).isEqualTo(250);
        assertThat(line.status()).isEqualTo(DueStatus.PARTIAL);
        assertThat(line.paidThrough()).isZero();
        assertThat(line.dueMonths()).containsExactly(1);
        assertThat(line.remaining()).isEqualTo(5250);
    }

    @Test
    void unpaidElapsedMonthsAreDueAndMemberIsLate() {
        var line = at("2026-11-15").line(member(), null, 0, scale(500, 30));
        assertThat(line.months().subList(0, 3)).containsExactly(MonthState.DUE, MonthState.DUE, MonthState.UPCOMING);
        assertThat(line.status()).isEqualTo(DueStatus.LATE);
        assertThat(line.dueMonths()).isEqualTo(List.of(0, 1));
        assertThat(line.paidThrough()).isNull();
    }

    @Test
    void graceBoundaryIsExclusive() {
        // Septembre échoit le 1er octobre (1er septembre + 30 jours) : dû seulement le lendemain.
        assertThat(at("2026-10-01").line(member(), null, 0, scale(500, 30)).status())
                .isEqualTo(DueStatus.UP_TO_DATE);
        assertThat(at("2026-10-02").line(member(), null, 0, scale(500, 30)).status())
                .isEqualTo(DueStatus.LATE);
        assertThat(at("2026-09-02")
                        .line(member(), null, 0, scale(500, 0))
                        .months()
                        .get(0))
                .isEqualTo(MonthState.DUE);
    }

    @Test
    void paymentAheadKeepsMemberUpToDate() {
        var line = at("2026-11-15").line(member(), null, 2000, scale(500, 30));
        assertThat(line.status()).isEqualTo(DueStatus.UP_TO_DATE);
        assertThat(line.paidThrough()).isEqualTo(3);
        assertThat(line.months().get(3)).isEqualTo(MonthState.PAID);
        assertThat(line.months().get(4)).isEqualTo(MonthState.UPCOMING);
    }
}
