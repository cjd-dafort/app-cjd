package mr.cjd.site.messages.infra;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import mr.cjd.site.messages.domain.MessageRow;

/**
 * Export CSV des messages (R-08) : BOM UTF-8, séparateur « ; » (Excel en locale française), fin de ligne CRLF, citation
 * RFC 4180. Une cellule qui commence par {@code = + - @}, une tabulation ou un retour chariot est précédée d'une
 * apostrophe (injection de formule). La note interne n'est jamais exportée.
 */
public final class MessageCsvWriter {

    private static final DateTimeFormatter DATE =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm").withZone(ZoneId.of("Africa/Nouakchott"));

    /** Numéro normalisé : commence par « + » mais n'est pas une formule. */
    private static final java.util.regex.Pattern PHONE = java.util.regex.Pattern.compile("^\\+\\d{8,15}$");

    private MessageCsvWriter() {}

    public static byte[] write(List<MessageRow> rows) {
        var out = new ByteArrayOutputStream();
        out.writeBytes(new byte[] {(byte) 0xEF, (byte) 0xBB, (byte) 0xBF});
        line(
                out,
                List.of(
                        "Reçu le",
                        "Nom",
                        "Profil",
                        "Contact",
                        "Type de contact",
                        "Langue",
                        "Statut",
                        "Traité le",
                        "Copie e-mail",
                        "Message"));
        for (var row : rows) {
            line(
                    out,
                    List.of(
                            DATE.format(row.receivedAt()),
                            row.name(),
                            row.profile().name(),
                            row.contact(),
                            row.contactType().name(),
                            row.language().name(),
                            row.status().name(),
                            row.handledAt() == null ? "" : DATE.format(row.handledAt()),
                            row.copyStatus().name(),
                            row.text()));
        }
        return out.toByteArray();
    }

    private static void line(ByteArrayOutputStream out, List<String> cells) {
        var builder = new StringBuilder();
        for (int i = 0; i < cells.size(); i++) {
            if (i > 0) {
                builder.append(';');
            }
            builder.append(cell(cells.get(i)));
        }
        builder.append("\r\n");
        out.writeBytes(builder.toString().getBytes(StandardCharsets.UTF_8));
    }

    static String cell(String value) {
        var safe = value;
        if (!PHONE.matcher(safe).matches() && !safe.isEmpty() && "=+-@\t\r".indexOf(safe.charAt(0)) >= 0) {
            safe = "'" + safe;
        }
        if (safe.contains(";") || safe.contains("\"") || safe.contains("\n") || safe.contains("\r")) {
            return "\"" + safe.replace("\"", "\"\"") + "\"";
        }
        return safe;
    }
}
