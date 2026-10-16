package mr.cjd.site.settings.domain;

import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import org.springframework.stereotype.Component;

/** Date au format {@code AAAA-MM-JJ}, pas dans le futur (R-08). */
@Component
class DateNormalizer implements ValueNormalizer {

    static final String ERROR = "Date invalide";
    private final Clock clock;

    DateNormalizer(Clock clock) {
        this.clock = clock;
    }

    @Override
    public SettingType type() {
        return SettingType.DATE;
    }

    @Override
    public Result normalize(SettingKey key, String raw) {
        try {
            var date = LocalDate.parse(raw.strip());
            if (date.isAfter(LocalDate.now(clock)) || date.getYear() < 1900) {
                return Result.refused(ERROR);
            }
            return Result.valid(date.toString());
        } catch (DateTimeParseException e) {
            return Result.refused(ERROR);
        }
    }
}
