package mr.cjd.site.cards.domain;

import java.time.LocalDate;

/**
 * Ce que la carte imprime (FR-003, planche {@code Carte-Membre}). {@code photo} est un JPEG ou {@code null} (initiales).
 */
public record CardPrint(
        String printedName,
        String categoryLabel,
        String memberNumber,
        String fiscalYearLabel,
        LocalDate validUntil,
        String verificationCode,
        String verificationUrl,
        byte[] photo) {

    /** Initiales du nom imprimé (deux au plus), en majuscules. */
    public String initials() {
        var words = printedName.strip().split("\\s+");
        var initials = new StringBuilder();
        for (var word : words) {
            if (!word.isEmpty() && initials.length() < 2) {
                initials.appendCodePoint(Character.toUpperCase(word.codePointAt(0)));
            }
        }
        if (words.length > 2 && initials.length() == 2) {
            // Prénom et dernier nom.
            initials.setLength(1);
            initials.appendCodePoint(Character.toUpperCase(words[words.length - 1].codePointAt(0)));
        }
        return initials.toString();
    }
}
