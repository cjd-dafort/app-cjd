package mr.cjd.site.reports.infra;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class GrantReportPdfTests {

    @Test
    @DisplayName("Le premier du mois s'écrit « 1er »")
    void firstDayOfTheMonthIsOrdinal() {
        assertThat(GrantReportPdf.longDate(LocalDate.of(2026, 9, 1))).isEqualTo("1er septembre 2026");
        assertThat(GrantReportPdf.longDate(LocalDate.of(2027, 8, 31))).isEqualTo("31 août 2027");
        assertThat(GrantReportPdf.longDate(LocalDate.of(2026, 10, 11))).isEqualTo("11 octobre 2026");
    }
}
