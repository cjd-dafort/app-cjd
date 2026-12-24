package mr.cjd.site.dashboard.infra;

import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.CsvWriter;
import mr.cjd.site.dashboard.domain.AuditLogEntry;

/** Export CSV du journal (SPEC 011.1, FR-020) : heure de Nouakchott à la seconde, mêmes textes qu'à l'écran. */
public final class AuditLogCsv {

    private static final DateTimeFormatter MOMENT =
            DateTimeFormatter.ofPattern("uuuu-MM-dd HH:mm:ss").withZone(ZoneId.of("Africa/Nouakchott"));
    private static final Pattern ARABIC = Pattern.compile("\\p{InArabic}");

    private AuditLogCsv() {}

    public static byte[] write(List<AuditLogEntry> entries) {
        var csv = new CsvWriter().line(List.of("Date et heure", "Personne", "Action", "Détail", "Domaine"));
        for (var entry : entries) {
            csv.line(List.of(
                    MOMENT.format(entry.at()),
                    entry.actorName(),
                    entry.actionLabel(),
                    detail(entry),
                    entry.domainLabel()));
        }
        return csv.bytes();
    }

    /** « Taxi des enseignants · catégorie : Autres → Transport » ; « Aminata D. : Éditeur → Trésorier ». */
    static String detail(AuditLogEntry entry) {
        if (entry.changes().isEmpty()) {
            return entry.detail();
        }
        var separator = entry.changes().getFirst().field() == null ? " : " : " · ";
        return isolate(entry.detail())
                + separator
                + entry.changes().stream().map(AuditLogCsv::change).collect(Collectors.joining(" ; "));
    }

    private static String change(ActivityChange change) {
        var name = change.field() == null ? "" : change.field() + " : ";
        return name + (change.masked() ? "modifié" : value(change.from()) + " → " + value(change.to()));
    }

    private static String value(String value) {
        return value == null ? "(vide)" : isolate(value);
    }

    /** Isolats Unicode autour d'un texte arabe : sans eux, « ancienne → nouvelle » s'afficherait à l'envers (R-07). */
    private static String isolate(String text) {
        return ARABIC.matcher(text).find() ? "\u2068" + text + "\u2069" : text;
    }
}
