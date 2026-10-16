package mr.cjd.site.settings.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;

class DateNormalizerTests {

    private final DateNormalizer normalizer =
            new DateNormalizer(Clock.fixed(Instant.parse("2026-10-09T12:00:00Z"), ZoneId.of("Africa/Nouakchott")));

    private ValueNormalizer.Result normalize(String raw) {
        return normalizer.normalize(SettingKey.CREATION_DATE, raw);
    }

    @Test
    void acceptsPastDateOrToday() {
        assertThat(normalize("2025-03-14").value()).isEqualTo("2025-03-14");
        assertThat(normalize(" 2026-10-09 ").value()).isEqualTo("2026-10-09");
    }

    @Test
    void rejectsInvalidOrFutureDate() {
        for (var input :
                new String[] {"14/03/2025", "2025-13-01", "2025-02-30", "demain", "2026-10-10", "1850-01-01"}) {
            assertThat(normalize(input).error()).as(input).isEqualTo("Date invalide");
        }
    }
}
