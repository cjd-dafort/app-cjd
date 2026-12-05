package mr.cjd.site.cashbook.domain;

import java.time.LocalDate;
import java.time.Month;

/**
 * Exercice de la caisse, désigné par son année de début : {@code 2026} est « 2026-2027 ». Il change le 1er septembre,
 * comme l'année scolaire des actions (SPEC 006 ; clarification de la SPEC 013).
 */
public record FiscalYear(int start) {

    public static FiscalYear of(LocalDate date) {
        return new FiscalYear(date.getMonthValue() >= Month.SEPTEMBER.getValue() ? date.getYear() : date.getYear() - 1);
    }

    public LocalDate firstDay() {
        return LocalDate.of(start, Month.SEPTEMBER, 1);
    }

    public LocalDate lastDay() {
        return LocalDate.of(start + 1, Month.AUGUST, 31);
    }

    public String label() {
        return start + "-" + (start + 1);
    }
}
