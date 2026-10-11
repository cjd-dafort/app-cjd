package mr.cjd.site.content.domain;

import java.time.Clock;
import java.time.LocalDate;
import java.time.Month;
import java.util.ArrayList;
import java.util.List;

/**
 * Année scolaire, désignée par son année de début : {@code 2025} est « 2025-2026 » (R-04). Elle change le 1er septembre
 * (point ouvert n° 7 de la spec fonctionnelle). Les années proposées vont de {@link #FIRST} à l'année en cours.
 */
public record SchoolYear(int start) {

    /** Première année proposée : 2024-2025. */
    public static final int FIRST = 2024;

    /** L'année scolaire d'une date : à partir du 1er septembre, l'année commencée ; avant, la précédente. */
    public static SchoolYear of(LocalDate date) {
        return new SchoolYear(date.getMonthValue() >= Month.SEPTEMBER.getValue() ? date.getYear() : date.getYear() - 1);
    }

    public static SchoolYear current(Clock clock) {
        return of(LocalDate.now(clock));
    }

    /** Les années proposées, la plus récente d'abord. */
    public static List<SchoolYear> available(Clock clock) {
        var years = new ArrayList<SchoolYear>();
        for (int start = Math.max(current(clock).start(), FIRST); start >= FIRST; start--) {
            years.add(new SchoolYear(start));
        }
        return years;
    }

    /** Vrai si l'année fait partie de celles proposées. */
    public static boolean isAvailable(int start, Clock clock) {
        return start >= FIRST && start <= current(clock).start();
    }

    /** « 2025-2026 ». */
    public String label() {
        return start + "-" + (start + 1);
    }
}
