package mr.cjd.site.cashbook.infra;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.common.listing.ListExport;
import mr.cjd.site.common.listing.ListExport.Column;
import mr.cjd.site.common.listing.ListExport.Type;

/** Colonnes des exports de la caisse (SPEC 011.2) : Excel reprend celles du CSV, le PDF celles de l'écran. */
public final class TransactionSheet {

    private TransactionSheet() {}

    public static ListExport workbook(List<TransactionQueries.Row> rows, Map<UUID, String> names) {
        return new ListExport(
                "Caisse",
                null,
                List.of(
                        new Column("Date", 12, Type.DATE),
                        new Column("Type", 12, Type.TEXT),
                        new Column("Statut", 12, Type.TEXT),
                        new Column("Libellé", 40, Type.TEXT),
                        new Column("Catégorie", 22, Type.TEXT),
                        new Column("Compte", 20, Type.TEXT),
                        new Column("Compte destination", 20, Type.TEXT),
                        new Column("Bénéficiaire", 26, Type.TEXT),
                        new Column("Montant (MRU)", 15, Type.NUMBER),
                        new Column("Justificatif", 12, Type.TEXT),
                        new Column("Saisi par", 22, Type.TEXT),
                        new Column("Validé ou rejeté par", 22, Type.TEXT),
                        new Column("Motif", 30, Type.TEXT),
                        new Column("Contre-passation", 16, Type.TEXT),
                        new Column("Date à confirmer", 16, Type.TEXT)),
                rows.stream()
                        .map(row -> Arrays.<Object>asList(
                                row.date(),
                                TransactionCsv.type(row),
                                TransactionCsv.status(row),
                                row.label(),
                                row.categoryName(),
                                row.accountName(),
                                row.targetAccountName(),
                                row.payee(),
                                row.signedAmount(),
                                row.hasReceipt() ? "oui" : "non",
                                names.get(row.createdBy()),
                                row.decidedBy() == null ? null : names.get(row.decidedBy()),
                                row.rejectReason() != null ? row.rejectReason() : row.cancelReason(),
                                row.reversal() ? "oui" : "non",
                                row.datePending() ? "oui" : "non"))
                        .toList());
    }

    public static ListExport print(List<TransactionQueries.Row> rows, String subtitle) {
        return new ListExport(
                "Opérations de caisse",
                subtitle,
                List.of(
                        new Column("Date", 11, Type.DATE),
                        new Column("Libellé", 34, Type.TEXT),
                        new Column("Tiers", 20, Type.TEXT),
                        new Column("Catégorie", 18, Type.TEXT),
                        new Column("Compte", 20, Type.TEXT),
                        new Column("Montant (MRU)", 14, Type.NUMBER),
                        new Column("Statut", 14, Type.TEXT)),
                rows.stream()
                        .map(row -> Arrays.<Object>asList(
                                row.date(),
                                row.label(),
                                row.payee(),
                                row.categoryName() == null ? "Transfert" : row.categoryName(),
                                row.targetAccountName() == null
                                        ? row.accountName()
                                        : row.accountName() + " vers " + row.targetAccountName(),
                                row.signedAmount(),
                                row.datePending()
                                        ? "Date à confirmer"
                                        : row.reversal() ? "Contre-passation" : TransactionCsv.status(row)))
                        .toList());
    }
}
