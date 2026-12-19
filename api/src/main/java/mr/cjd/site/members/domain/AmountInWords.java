package mr.cjd.site.members.domain;

/** Nombre entier en toutes lettres, en français (reçu de cotisation, R-08) : « quatre-vingt mille », « deux cent un ». */
public final class AmountInWords {

    private static final String[] UNITS = {
        "zéro",
        "un",
        "deux",
        "trois",
        "quatre",
        "cinq",
        "six",
        "sept",
        "huit",
        "neuf",
        "dix",
        "onze",
        "douze",
        "treize",
        "quatorze",
        "quinze",
        "seize",
        "dix-sept",
        "dix-huit",
        "dix-neuf"
    };
    private static final String[] TENS = {"", "", "vingt", "trente", "quarante", "cinquante", "soixante"};

    private AmountInWords() {}

    public static String of(long amount) {
        if (amount < 0 || amount >= 1_000_000_000_000L) {
            throw new IllegalArgumentException("Montant hors plage : " + amount);
        }
        if (amount == 0) {
            return UNITS[0];
        }
        var text = new StringBuilder();
        long rest = amount;
        rest = large(text, rest, 1_000_000_000L, "milliard");
        rest = large(text, rest, 1_000_000L, "million");
        int thousands = (int) (rest / 1000);
        if (thousands > 0) {
            // « mille » est invariable et ne prend pas « un » ; devant lui, « vingt » et « cent » non plus.
            append(text, thousands == 1 ? "mille" : below1000(thousands, false) + " mille");
        }
        int last = (int) (rest % 1000);
        if (last > 0) {
            append(text, below1000(last, true));
        }
        return text.toString();
    }

    private static long large(StringBuilder text, long rest, long scale, String name) {
        int count = (int) (rest / scale);
        if (count > 0) {
            // « million » et « milliard » sont des noms : « quatre-vingts millions ».
            append(text, below1000(count, true) + " " + name + (count > 1 ? "s" : ""));
        }
        return rest % scale;
    }

    private static void append(StringBuilder text, String part) {
        if (!text.isEmpty()) {
            text.append(' ');
        }
        text.append(part);
    }

    private static String below1000(int n, boolean plural) {
        int hundreds = n / 100;
        int rest = n % 100;
        if (hundreds == 0) {
            return below100(rest, plural);
        }
        var prefix = hundreds == 1 ? "cent" : UNITS[hundreds] + " cent";
        if (rest == 0) {
            return prefix + (hundreds > 1 && plural ? "s" : "");
        }
        return prefix + " " + below100(rest, plural);
    }

    private static String below100(int n, boolean plural) {
        if (n < 20) {
            return UNITS[n];
        }
        if (n >= 80) {
            return n == 80 ? "quatre-vingt" + (plural ? "s" : "") : "quatre-vingt-" + UNITS[n - 80];
        }
        int ten = n >= 60 ? 6 : n / 10;
        int unit = n - ten * 10;
        if (unit == 0) {
            return TENS[ten];
        }
        return TENS[ten] + (unit == 1 || unit == 11 ? " et " : "-") + UNITS[unit];
    }
}
