package mr.cjd.site.common;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Fichier CSV pour Excel en locale française (SPEC 009 R-08, SPEC 013 R-10) : BOM UTF-8, séparateur « ; », fin de ligne
 * CRLF, citation RFC 4180. Une cellule qui commence par {@code = + - @}, une tabulation ou un retour chariot est précédée
 * d'une apostrophe (injection de formule), sauf un numéro de téléphone normalisé ou un montant signé.
 */
public final class CsvWriter {

    private static final Pattern QUOTED = Pattern.compile("[;,\"\\t\\n\\r]");

    /** Numéro normalisé ou montant négatif : commence par « + » ou « - » mais n'est pas une formule. */
    private static final Pattern SAFE_NUMBER = Pattern.compile("^(\\+\\d{8,15}|-\\d+)$");

    private final ByteArrayOutputStream out = new ByteArrayOutputStream();

    public CsvWriter() {
        out.writeBytes(new byte[] {(byte) 0xEF, (byte) 0xBB, (byte) 0xBF});
    }

    public CsvWriter line(List<String> cells) {
        var builder = new StringBuilder();
        for (int i = 0; i < cells.size(); i++) {
            if (i > 0) {
                builder.append(';');
            }
            builder.append(cell(cells.get(i)));
        }
        builder.append("\r\n");
        out.writeBytes(builder.toString().getBytes(StandardCharsets.UTF_8));
        return this;
    }

    public byte[] bytes() {
        return out.toByteArray();
    }

    public static String cell(String value) {
        var safe = value == null ? "" : value;
        if (!SAFE_NUMBER.matcher(safe).matches() && !safe.isEmpty() && "=+-@\t\r".indexOf(safe.charAt(0)) >= 0) {
            safe = "'" + safe;
        }
        // Virgule et tabulation aussi : un tableur réglé sur ces séparateurs couperait la cellule et lirait la suite
        // comme
        // une formule (« Fête,=… »).
        if (QUOTED.matcher(safe).find()) {
            return "\"" + safe.replace("\"", "\"\"") + "\"";
        }
        return safe;
    }
}
