package mr.cjd.site.content.domain;

import java.text.Normalizer;
import java.util.Locale;
import java.util.function.Predicate;

/**
 * Adresse lisible d'une actualité (research.md R4) : tirée du titre français, en minuscules ASCII séparées par des
 * tirets, 80 caractères au plus ; en cas de collision, suffixe {@code -2}, {@code -3}… Le slug arabe est le même.
 */
public final class Slugs {

    static final int MAX = 80;
    static final String FALLBACK = "actualite";

    private Slugs() {}

    /** « Les cours de vacances ont démarré ! » → {@code les-cours-de-vacances-ont-demarre}. */
    public static String of(String title) {
        if (title == null) {
            return FALLBACK;
        }
        var ascii = Normalizer.normalize(title, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .replace("œ", "oe")
                .replace("Œ", "oe")
                .replace("æ", "ae")
                .replace("Æ", "ae")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (ascii.length() > MAX) {
            ascii = ascii.substring(0, MAX).replaceAll("-+$", "");
        }
        return ascii.isEmpty() ? FALLBACK : ascii;
    }

    /** Premier slug libre à partir de {@code base} : {@code base}, puis {@code base-2}, {@code base-3}… */
    public static String unique(String base, Predicate<String> taken) {
        if (!taken.test(base)) {
            return base;
        }
        for (int i = 2; ; i++) {
            var candidate = base + "-" + i;
            if (!taken.test(candidate)) {
                return candidate;
            }
        }
    }
}
