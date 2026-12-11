package mr.cjd.site.reports.infra;

import java.util.List;
import mr.cjd.site.common.CsvWriter;
import mr.cjd.site.reports.domain.GrantReport;

/** Exports CSV des rapports (FR-010) : format commun {@link CsvWriter} (BOM, « ; », CRLF, anti-formule). */
public final class ReportCsv {

    private ReportCsv() {}

    public static String type(String type) {
        return switch (type) {
            case "INCOME" -> "Recette";
            case "EXPENSE" -> "Dépense";
            case "TRANSFER" -> "Transfert";
            default -> type;
        };
    }

    public static String status(String status) {
        return switch (status) {
            case "PENDING" -> "À valider";
            case "VALIDATED" -> "Validée";
            case "REJECTED" -> "Refusée";
            case "CANCELLED" -> "Annulée";
            default -> status;
        };
    }

    /** Opérations rattachées à une subvention, avec la référence de leur justificatif. */
    public static byte[] grant(GrantReport report) {
        var csv = new CsvWriter()
                .line(List.of(
                        "Date", "Type", "Libellé", "Catégorie", "Montant (MRU)", "Statut", "Compté", "Justificatif"));
        for (var t : report.transactions()) {
            csv.line(List.of(
                    t.date().toString(),
                    type(t.type()),
                    t.label() == null ? "" : t.label(),
                    t.category() == null ? "" : t.category(),
                    Long.toString(t.amount()),
                    status(t.status()),
                    t.counted() ? "Oui" : "Non",
                    t.receiptReference() == null ? "" : t.receiptReference()));
        }
        return csv.bytes();
    }
}
