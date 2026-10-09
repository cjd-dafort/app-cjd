package mr.cjd.site.content.domain;

import java.text.Normalizer;
import java.util.regex.Pattern;

/**
 * Nettoie un texte saisi dans l'accroche (R-07) : NFC, espaces de bord retirés, retours à la ligne et espaces multiples
 * ramenés à un seul espace, valeur vide ou blanche → {@code null}. Les caractères de contrôle et les caractères de
 * formatage bidirectionnel invisibles (qui permettraient d'inverser l'affichage d'un texte) sont refusés.
 */
public final class InputNormalizer {

    /** Retours à la ligne et espaces de toute nature (y compris insécables) à réduire. */
    private static final Pattern BLANKS = Pattern.compile("[\\s\\p{Zs}]+");

    private InputNormalizer() {}

    /** Résultat : la valeur nettoyée (ou {@code null}) et, si le texte est refusé, {@code forbidden = true}. */
    public record Result(String value, boolean forbidden) {}

    public static Result normalize(String text) {
        if (text == null) {
            return new Result(null, false);
        }
        var nfc = Normalizer.normalize(text, Normalizer.Form.NFC);
        for (int i = 0; i < nfc.length(); ) {
            int pointDeCode = nfc.codePointAt(i);
            if (isForbidden(pointDeCode)) {
                return new Result(null, true);
            }
            i += Character.charCount(pointDeCode);
        }
        var own = BLANKS.matcher(nfc).replaceAll(" ").strip();
        return new Result(own.isEmpty() ? null : own, false);
    }

    /** Longueur en points de code (une lettre hors plan de base compte pour un). */
    public static int length(String text) {
        return text == null ? 0 : text.codePointCount(0, text.length());
    }

    /** NFC, pour comparer deux textes qui ne diffèrent que par leur composition. */
    public static String nfc(String text) {
        return text == null ? null : Normalizer.normalize(text, Normalizer.Form.NFC);
    }

    private static boolean isForbidden(int pointDeCode) {
        if (Character.isWhitespace(pointDeCode) || Character.getType(pointDeCode) == Character.SPACE_SEPARATOR) {
            return false; // réduits plus loin
        }
        if (Character.isISOControl(pointDeCode)) {
            return true;
        }
        // Formatage bidirectionnel invisible : U+202A à U+202E (embeddings, remplacements) et U+2066 à U+2069
        // (isolats).
        // Les simples marques U+200E / U+200F sont tolérées : les claviers arabes les insèrent parfois à la saisie.
        return (pointDeCode >= 0x202A && pointDeCode <= 0x202E) || (pointDeCode >= 0x2066 && pointDeCode <= 0x2069);
    }
}
