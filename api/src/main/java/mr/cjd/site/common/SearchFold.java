package mr.cjd.site.common;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Repli de la recherche des listes (SPEC 011.1 R-04, SPEC 011.2 R-04) : même résultat que la fonction SQL {@code audit_fold}, pour les
 * textes qui ne sont pas dans la table (noms, phrases du catalogue) et pour la saisie.
 */
public final class SearchFold {

    private static final Pattern MARKS = Pattern.compile("[\\x{300}-\\x{36f}\\x{64b}-\\x{65f}\\x{670}]");
    private static final String BLANK = "[\\s\\x{a0}\\x{202f}]";
    private static final Pattern DIGIT_GAP = Pattern.compile("(\\d)" + BLANK + "+(?=\\d)");
    /** « 8 500 », « 1 250 000 » : un à trois chiffres, puis des groupes d'exactement trois. */
    private static final Pattern THOUSANDS = Pattern.compile("(?<!\\d)\\d{1,3}(?:" + BLANK + "\\d{3})+(?!\\d)");

    private SearchFold() {}

    public static String fold(String value) {
        if (value == null) {
            return "";
        }
        var plain = Normalizer.normalize(value, Normalizer.Form.NFD)
                .toLowerCase(Locale.ROOT)
                .replace('’', '\'');
        return DIGIT_GAP.matcher(MARKS.matcher(plain).replaceAll("")).replaceAll("$1");
    }

    /**
     * Mots repliés de la saisie. Seuls les groupes de milliers sont recollés : coller tous les nombres voisins rendrait
     * « CJD-0009 2026 » introuvable.
     */
    public static List<String> words(String input) {
        if (input == null) {
            return List.of();
        }
        var joined = THOUSANDS.matcher(input).replaceAll(m -> m.group().replaceAll(BLANK, ""));
        return Stream.of(joined.split(BLANK + "+"))
                .map(SearchFold::fold)
                .filter(w -> !w.isEmpty())
                .distinct()
                .toList();
    }
}
