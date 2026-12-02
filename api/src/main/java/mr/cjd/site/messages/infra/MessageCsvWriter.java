package mr.cjd.site.messages.infra;

import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import mr.cjd.site.common.CsvWriter;
import mr.cjd.site.messages.domain.MessageRow;

/**
 * Export CSV des messages (R-08) : BOM UTF-8, séparateur « ; » (Excel en locale française), fin de ligne CRLF, citation
 * RFC 4180. Une cellule qui commence par {@code = + - @}, une tabulation ou un retour chariot est précédée d'une
 * apostrophe (injection de formule). La note interne n'est jamais exportée.
 */
public final class MessageCsvWriter {

    private static final DateTimeFormatter DATE =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm").withZone(ZoneId.of("Africa/Nouakchott"));

    private MessageCsvWriter() {}

    public static byte[] write(List<MessageRow> rows) {
        var csv = new CsvWriter()
                .line(List.of(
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
            csv.line(List.of(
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
        return csv.bytes();
    }

    static String cell(String value) {
        return CsvWriter.cell(value);
    }
}
