package mr.cjd.site.cashbook.infra;

import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.common.CsvWriter;

/**
 * Export CSV du journal de caisse (US6-3, research R-10) : une ligne par opération filtrée, montant signé en MRU.
 * Aucun contenu de justificatif, seulement sa présence.
 */
public final class TransactionCsv {

    private static final DateTimeFormatter DATE = DateTimeFormatter.ISO_LOCAL_DATE;

    private TransactionCsv() {}

    public static byte[] write(List<TransactionQueries.Row> rows, Map<UUID, String> names) {
        var csv = new CsvWriter()
                .line(List.of(
                        "Date",
                        "Type",
                        "Statut",
                        "Libellé",
                        "Catégorie",
                        "Compte",
                        "Compte destination",
                        "Bénéficiaire",
                        "Montant (MRU)",
                        "Justificatif",
                        "Saisi par",
                        "Validé ou rejeté par",
                        "Motif",
                        "Contre-passation",
                        "Date à confirmer"));
        for (var row : rows) {
            csv.line(List.of(
                    DATE.format(row.date()),
                    type(row),
                    status(row),
                    row.label(),
                    nullToEmpty(row.categoryName()),
                    row.accountName(),
                    nullToEmpty(row.targetAccountName()),
                    nullToEmpty(row.payee()),
                    Long.toString(row.signedAmount()),
                    row.hasReceipt() ? "oui" : "non",
                    names.getOrDefault(row.createdBy(), ""),
                    row.decidedBy() == null ? "" : names.getOrDefault(row.decidedBy(), ""),
                    row.rejectReason() != null ? row.rejectReason() : nullToEmpty(row.cancelReason()),
                    row.reversal() ? "oui" : "non",
                    row.datePending() ? "oui" : "non"));
        }
        return csv.bytes();
    }

    static String type(TransactionQueries.Row row) {
        return switch (row.type()) {
            case INCOME -> "Recette";
            case EXPENSE -> "Dépense";
            case TRANSFER -> "Transfert";
        };
    }

    static String status(TransactionQueries.Row row) {
        return switch (row.status()) {
            case PENDING -> "À valider";
            case VALIDATED -> row.decidedBy() != null ? "Validée" : "Enregistrée";
            case REJECTED -> "Rejetée";
            case CANCELLED -> "Annulée";
        };
    }

    private static String nullToEmpty(String value) {
        return value == null ? "" : value;
    }
}
