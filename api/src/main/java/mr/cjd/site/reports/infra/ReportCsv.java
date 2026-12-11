package mr.cjd.site.reports.infra;

import java.util.List;
import mr.cjd.site.common.CsvWriter;
import mr.cjd.site.reports.domain.AnnualReport;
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

    /**
     * Bilan de l'exercice (US5) : sections séparées par une ligne vide — chiffres, recettes et dépenses par catégorie,
     * mois, soldes par compte (entrées et sorties comprenant les transferts) et total hors transferts.
     */
    public static byte[] annual(AnnualReport r) {
        var csv = new CsvWriter()
                .line(List.of("Bilan de l'exercice", r.label(), r.closed() ? "Clôturé" : "Non clôturé (provisoire)"))
                .line(List.of("Recettes", Long.toString(r.income())))
                .line(List.of("Dépenses", Long.toString(r.expense())))
                .line(List.of("Résultat", Long.toString(r.result())))
                .line(List.of("Disponible au " + r.availableOn(), Long.toString(r.available())))
                .line(List.of("Dépenses à valider (exclues)", Integer.toString(r.pendingExpenses())))
                .line(List.of());
        categories(csv, "Recettes par catégorie", r.incomeByCategory());
        categories(csv, "Dépenses par catégorie", r.expenseByCategory());
        csv.line(List.of("Mois", "Recettes (MRU)", "Dépenses (MRU)"));
        for (var m : r.monthly()) {
            csv.line(List.of(m.month(), Long.toString(m.income()), Long.toString(m.expense())));
        }
        csv.line(List.of())
                .line(List.of("Compte", "Ouverture (MRU)", "Entrées (MRU)", "Sorties (MRU)", "Clôture (MRU)"));
        for (var a : r.accounts()) {
            csv.line(List.of(
                    a.name() + (a.active() ? "" : " (désactivé)"),
                    Long.toString(a.opening()),
                    Long.toString(a.inflow()),
                    Long.toString(a.outflow()),
                    Long.toString(a.closing())));
        }
        var t = r.totals();
        csv.line(List.of(
                "Total hors transferts",
                Long.toString(t.opening()),
                Long.toString(t.inflow()),
                Long.toString(t.outflow()),
                Long.toString(t.closing())));
        return csv.bytes();
    }

    private static void categories(CsvWriter csv, String title, List<AnnualReport.AmountLine> lines) {
        csv.line(List.of(title, "Montant (MRU)", "Part (%)"));
        for (var line : lines) {
            csv.line(List.of(line.label(), Long.toString(line.amount()), Integer.toString(line.percent())));
        }
        csv.line(List.of());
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
