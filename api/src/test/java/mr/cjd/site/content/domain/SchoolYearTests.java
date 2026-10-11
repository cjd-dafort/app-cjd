package mr.cjd.site.content.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;

/** R-04 : l'année scolaire change le 1er septembre ; les années proposées vont de 2024-2025 à l'année en cours. */
class SchoolYearTests {

    private static Clock at(String date) {
        var zone = ZoneId.of("Africa/Nouakchott");
        return Clock.fixed(LocalDate.parse(date).atStartOfDay(zone).toInstant(), zone);
    }

    @Test
    void switchesOnFirstOfSeptember() {
        assertThat(SchoolYear.of(LocalDate.parse("2026-08-31")).label()).isEqualTo("2025-2026");
        assertThat(SchoolYear.of(LocalDate.parse("2026-09-01")).label()).isEqualTo("2026-2027");
        assertThat(SchoolYear.of(LocalDate.parse("2026-01-15")).start()).isEqualTo(2025);
    }

    @Test
    void availableYearsGoFromCurrentDownTo2024() {
        assertThat(SchoolYear.available(at("2026-10-11")))
                .extracting(SchoolYear::start)
                .containsExactly(2026, 2025, 2024);
        assertThat(SchoolYear.available(at("2025-03-01")))
                .extracting(SchoolYear::label)
                .containsExactly("2024-2025");
    }

    @Test
    void yearOutsideRangeIsNotAvailable() {
        var clock = at("2026-10-11");
        assertThat(SchoolYear.isAvailable(2023, clock)).isFalse();
        assertThat(SchoolYear.isAvailable(2027, clock)).isFalse();
        assertThat(SchoolYear.isAvailable(2024, clock)).isTrue();
    }
}
