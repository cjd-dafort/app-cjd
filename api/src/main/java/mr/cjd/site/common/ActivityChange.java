package mr.cjd.site.common;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

/**
 * Changement d'un champ, tel qu'il s'affiche au journal d'activité (SPEC 011.1, FR-002). {@code field} est un libellé
 * français, nul quand le détail de l'activité le dit déjà ; {@code from} et {@code to} sont des textes figés, nuls pour
 * une valeur absente. {@code masked} : donnée sensible, texte long ou image, dont les valeurs ne sont pas enregistrées.
 */
public record ActivityChange(String field, String from, String to, boolean masked) {

    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d MMM uuuu", Locale.FRENCH);
    private static final DateTimeFormatter MOMENT =
            DateTimeFormatter.ofPattern("d MMM uuuu 'à' HH:mm", Locale.FRENCH).withZone(ZoneId.of("Africa/Nouakchott"));

    public ActivityChange {
        if (masked && (from != null || to != null)) {
            throw new IllegalArgumentException("Un changement masqué ne porte aucune valeur");
        }
    }

    public static ActivityChange of(String field, String from, String to) {
        return new ActivityChange(field, blankToNull(from), blankToNull(to), false);
    }

    public static ActivityChange masked(String field) {
        return new ActivityChange(field, null, null, true);
    }

    public static Collector collect() {
        return new Collector();
    }

    /** « 8 500 MRU », espaces insécables. */
    public static String money(Number amount) {
        return amount == null
                ? null
                : String.format(Locale.ROOT, "%,d", amount.longValue()).replace(',', '\u00a0') + "\u00a0MRU";
    }

    /** « 24 déc. 2026 ». */
    public static String day(LocalDate date) {
        return date == null ? null : DAY.format(date);
    }

    /** « 24 déc. 2026 à 18:40 », heure de Nouakchott. */
    public static String moment(Instant instant) {
        return instant == null ? null : MOMENT.format(instant);
    }

    public static String yesNo(boolean value) {
        return value ? "oui" : "non";
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    /** Rassemble les changements d'un enregistrement ; un champ inchangé n'est jamais cité. */
    public static final class Collector {

        private final List<ActivityChange> changes = new ArrayList<>();

        private Collector() {}

        /** Champ court, avec ses deux valeurs affichables. */
        public Collector value(String field, String before, String after) {
            var change = of(field, before, after);
            if (!Objects.equals(change.from(), change.to())) {
                changes.add(change);
            }
            return this;
        }

        /** Texte bilingue court (titre, lieu, bouton) : les deux valeurs de chaque langue modifiée. */
        public Collector text(String field, BilingualText before, BilingualText after) {
            value(field + " (français)", before == null ? null : before.fr(), after == null ? null : after.fr());
            return value(field + " (arabe)", before == null ? null : before.ar(), after == null ? null : after.ar());
        }

        /** Champ cité sans valeur : donnée sensible, texte long ou image. */
        public Collector masked(String field, Object before, Object after) {
            var from = before instanceof String s ? blankToNull(s) : before;
            var to = after instanceof String s ? blankToNull(s) : after;
            if (!Objects.equals(from, to)) {
                changes.add(ActivityChange.masked(field));
            }
            return this;
        }

        /** Texte bilingue long : une mention par langue modifiée. */
        public Collector maskedText(String field, BilingualText before, BilingualText after) {
            masked(field + " (français)", before == null ? null : before.fr(), after == null ? null : after.fr());
            return masked(field + " (arabe)", before == null ? null : before.ar(), after == null ? null : after.ar());
        }

        public List<ActivityChange> list() {
            return List.copyOf(changes);
        }
    }
}
