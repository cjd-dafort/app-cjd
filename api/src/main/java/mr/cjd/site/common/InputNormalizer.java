package mr.cjd.site.common;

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

    /**
     * Comme {@link #normalize} mais conserve les retours à la ligne (message de plusieurs lignes) : fins de ligne
     * ramenées à {@code \n}, espaces de bord de chaque ligne retirés, plus d'une ligne vide d'affilée ramenée à une.
     */
    public static Result normalizeMultiline(String text) {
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
        var lines = nfc.replace("\r\n", "\n").replace('\r', '\n').split("\n", -1);
        var result = new StringBuilder();
        int emptyLines = 0;
        for (var line : lines) {
            var clean = BLANKS.matcher(line).replaceAll(" ").strip();
            if (clean.isEmpty()) {
                emptyLines++;
                continue;
            }
            if (result.length() > 0) {
                result.append(emptyLines > 0 ? "\n\n" : "\n");
            }
            emptyLines = 0;
            result.append(clean);
        }
        return new Result(result.length() == 0 ? null : result.toString(), false);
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
        // Caractères de formatage invisibles (catégorie Cf) : formatage bidirectionnel (U+202A à U+202E, U+2066 à
        // U+2069), espaces de largeur nulle, U+FEFF, étiquettes… Un texte qui n'en contiendrait que s'afficherait vide
        // au lieu du repère (principe V). Les simples marques de sens (U+200E, U+200F, U+061C) sont tolérées : les
        // claviers arabes les insèrent parfois à la saisie.
        if (pointDeCode == 0x200E || pointDeCode == 0x200F || pointDeCode == 0x061C) {
            return false;
        }
        return Character.getType(pointDeCode) == Character.FORMAT;
    }
}
