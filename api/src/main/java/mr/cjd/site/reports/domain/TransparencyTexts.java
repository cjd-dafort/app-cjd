package mr.cjd.site.reports.domain;

/**
 * Textes d'une langue de la synthèse (≤ 400 caractères chacun). {@code {exercice}} et {@code {suivant}} sont remplacés
 * par l'exercice (« 2025-2026 ») et le suivant au calcul.
 */
public record TransparencyTexts(String intro, String directShare, String remaining, String remainingNone) {

    static final int MAX = 400;

    public static TransparencyTexts empty() {
        return new TransparencyTexts("", "", "", "");
    }

    /** Introduction, phrase sur la part aux élèves et la phrase « restant » qui s'applique sont remplies. */
    public boolean complete(long remainingAmount) {
        return filled(intro) && filled(directShare) && filled(remainingAmount > 0 ? remaining : remainingNone);
    }

    TransparencyTexts withYear(String label, String next) {
        return new TransparencyTexts(
                fill(intro, label, next),
                fill(directShare, label, next),
                fill(remaining, label, next),
                fill(remainingNone, label, next));
    }

    static boolean filled(String text) {
        return text != null && !text.isBlank();
    }

    private static String fill(String text, String label, String next) {
        return text == null
                ? ""
                : text.replace("{exercice}", label).replace("{suivant}", next).strip();
    }
}
