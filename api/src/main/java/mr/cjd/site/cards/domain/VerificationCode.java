package mr.cjd.site.cards.domain;

import java.security.SecureRandom;
import java.util.Locale;
import java.util.Optional;

/**
 * Code de vérification d'une carte (FR-005, research.md R-03) : 60 bits aléatoires, 12 symboles de la base 32 de
 * Crockford, stocké sans tirets, affiché {@code XXXX-XXXX-XXXX}.
 */
public final class VerificationCode {

    static final String ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
    public static final int LENGTH = 12;
    private static final SecureRandom RANDOM = new SecureRandom();

    private VerificationCode() {}

    public static String generate() {
        long bits = RANDOM.nextLong() >>> 4; // 60 bits
        var code = new char[LENGTH];
        for (int i = LENGTH - 1; i >= 0; i--) {
            code[i] = ALPHABET.charAt((int) (bits & 31));
            bits >>>= 5;
        }
        return new String(code);
    }

    public static String display(String code) {
        return code.substring(0, 4) + "-" + code.substring(4, 8) + "-" + code.substring(8, 12);
    }

    /**
     * Saisie libre → code stocké : majuscules, sans tirets ni espaces, {@code O}→{@code 0}, {@code I}/{@code L}→{@code
     * 1}. Vide si le résultat n'est pas un code de 12 symboles valides.
     */
    public static Optional<String> normalize(String input) {
        if (input == null || input.length() > 40) {
            return Optional.empty();
        }
        var code = input.toUpperCase(Locale.ROOT)
                .replaceAll("[\\s-]", "")
                .replace('O', '0')
                .replace('I', '1')
                .replace('L', '1');
        if (code.length() != LENGTH) {
            return Optional.empty();
        }
        for (int i = 0; i < LENGTH; i++) {
            if (ALPHABET.indexOf(code.charAt(i)) < 0) {
                return Optional.empty();
            }
        }
        return Optional.of(code);
    }
}
