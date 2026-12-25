package mr.cjd.site.members.domain;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.NumberFormat;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import mr.cjd.site.common.Language;
import mr.cjd.site.common.PhoneNumbers;

/**
 * Textes WhatsApp des cotisations, en français et en arabe (R-09). Formulation sobre ; les textes arabes sont
 * [À CONFIRMER] par le bureau avant la production. Rien ne part sans l'action du trésorier.
 */
public final class DueMessages {

    private static final List<String> MONTHS_FR = List.of(
            "septembre",
            "octobre",
            "novembre",
            "décembre",
            "janvier",
            "février",
            "mars",
            "avril",
            "mai",
            "juin",
            "juillet",
            "août");

    /** Noms des mois en arabe : [À CONFIRMER] par le bureau. */
    private static final List<String> MONTHS_AR = List.of(
            "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر", "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو",
            "أغسطس");

    /** Janvier est le cinquième mois de l'exercice : à partir de lui, l'année civile est la suivante. */
    private static final int JANUARY = 4;

    private DueMessages() {}

    static String receipt(
            Language language,
            String name,
            String club,
            long amount,
            int fiscalYear,
            List<Integer> months,
            String number) {
        var period = months(language, fiscalYear, months);
        if (language == Language.AR) {
            return "مرحبا " + isolateName(name) + "، استلم " + isolateName(club) + " اشتراكك بمبلغ "
                    + amount(language, amount) + " عن " + period + ".\nرقم الوصل: " + isolate(number) + ". شكرا لك.";
        }
        return "Bonjour " + name + ", le " + club + " a bien reçu votre cotisation de " + amount(language, amount)
                + " pour " + period + ".\nReçu n° " + number + ". Merci !";
    }

    /**
     * Relance (SPEC 014.3, textes des planches BO-*-Relance). {@code sender} nul : le message est signé du bureau ; {@code club} nul : il n'est pas cité.
     * {@code partial} : parmi les mois dus, ceux dont une part est déjà versée. Un numéro de paiement nul n'est pas cité.
     */
    static String reminder(
            Language language,
            String name,
            String sender,
            String club,
            long amount,
            int fiscalYear,
            List<Integer> months,
            List<Integer> partial,
            String bankily,
            String masrvi) {
        var period = months(language, fiscalYear, months);
        var due = amount(language, amount);
        if (language == Language.AR) {
            var office = club == null ? "معك مكتب النادي" : "معك مكتب " + isolateName(club);
            var from = sender == null
                    ? office
                    : "معك " + isolateName(sender) + (club == null ? "" : " من " + isolateName(club));
            var situation = partial.isEmpty()
                    ? "اشتراكك عن " + period + " (" + due + ") لم يُسدَّد بعد."
                    : "لم يكتمل بعد دفع اشتراكك عن " + period + ": المبلغ المتبقي " + due + "، مع احتساب ما دفعته عن "
                            + months(language, fiscalYear, partial) + ".";
            return "مرحبا " + isolateName(name) + "، " + from + ".\n" + situation + "\n"
                    + payment(language, bankily, masrvi) + " شكرا لدعمك!";
        }
        var office = "c'est le bureau du " + (club == null ? "club" : club);
        var from = sender == null ? office : "c'est " + sender + (club == null ? "" : ", du " + club);
        // « d'octobre », « d'avril », « d'août ».
        var dues = "Ta cotisation " + ("oa".indexOf(period.charAt(0)) >= 0 ? "d'" : "de ") + period;
        var situation = partial.isEmpty()
                ? dues + " (" + due + ") n'est pas encore réglée."
                : dues + " n'est pas encore soldée : il reste " + due + ", en tenant compte de ton versement pour "
                        + months(language, fiscalYear, partial) + ".";
        // « du C.J.D. » porte déjà son point.
        return "Bonjour " + name + ", " + from + (from.endsWith(".") ? "\n" : ".\n") + situation + "\n"
                + payment(language, bankily, masrvi) + " Merci pour ton soutien !";
    }

    private static String payment(Language language, String bankily, String masrvi) {
        boolean arabic = language == Language.AR;
        var ways = new ArrayList<String>();
        if (bankily != null && bankily.equals(masrvi)) {
            ways.add(
                    arabic
                            ? "عبر بنكيلي أو مصرفي على الرقم " + number(language, bankily)
                            : "par Bankily ou Masrvi au " + number(language, bankily));
        } else {
            if (bankily != null) {
                ways.add((arabic ? "عبر بنكيلي على الرقم " : "par Bankily au ") + number(language, bankily));
            }
            if (masrvi != null) {
                ways.add((arabic ? "عبر مصرفي على الرقم " : "par Masrvi au ") + number(language, masrvi));
            }
        }
        ways.add(arabic ? "نقدا في الاجتماع القادم" : "en espèces lors de la prochaine réunion");
        return arabic
                ? "يمكنك الدفع " + String.join("، أو ", ways) + "."
                : "Tu peux payer " + String.join(", ou ", ways) + ".";
    }

    /** Numéro local groupé par deux chiffres, lisible dans les deux sens d'écriture. */
    private static String number(Language language, String number) {
        var text = number.matches("[0-9]{8}") ? PhoneNumbers.group(number) : number;
        return language == Language.AR ? isolate(text) : text;
    }

    /** « novembre et décembre 2026 », « décembre 2026 et janvier 2027 » : l'année suit le dernier mois qui la porte. */
    public static String months(Language language, int fiscalYear, List<Integer> months) {
        var names = language == Language.AR ? MONTHS_AR : MONTHS_FR;
        var labels = new ArrayList<String>();
        for (int i = 0; i < months.size(); i++) {
            int month = months.get(i);
            boolean lastOfYear = i == months.size() - 1 || (month < JANUARY && months.get(i + 1) >= JANUARY);
            int year = month < JANUARY ? fiscalYear : fiscalYear + 1;
            var yearText = language == Language.AR ? isolate(String.valueOf(year)) : String.valueOf(year);
            labels.add(names.get(month) + (lastOfYear ? " " + yearText : ""));
        }
        if (labels.size() <= 1) {
            return String.join("", labels);
        }
        var head = labels.subList(0, labels.size() - 1);
        return language == Language.AR
                ? String.join("، ", head) + " و" + labels.getLast()
                : String.join(", ", head) + " et " + labels.getLast();
    }

    /** Montant groupé par milliers avec une espace insécable ordinaire, présente dans toutes les polices. */
    public static String mru(long amount) {
        return NumberFormat.getIntegerInstance(Locale.FRANCE).format(amount).replace('\u202F', '\u00A0') + "\u00A0MRU";
    }

    static String whatsappUrl(String number, String text) {
        return "https://wa.me/" + number + "?text="
                + URLEncoder.encode(text, StandardCharsets.UTF_8).replace("+", "%20");
    }

    private static String amount(Language language, long amount) {
        return language == Language.AR ? isolate(mru(amount)) : mru(amount);
    }

    /** Nombre ou numéro lu de gauche à droite dans un texte arabe (marques d'isolement Unicode). */
    private static String isolate(String text) {
        return "\u2066" + text + "\u2069";
    }

    /** Nom dont le sens suit sa première lettre : latin ou arabe, il ne déplace pas la ponctuation voisine. */
    private static String isolateName(String text) {
        return "\u2068" + text + "\u2069";
    }
}
