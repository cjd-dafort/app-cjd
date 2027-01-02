package mr.cjd.site.reports.infra;

import java.util.List;
import mr.cjd.site.common.CsvWriter;
import mr.cjd.site.reports.domain.AnnualReport;

/** Export CSV du bilan (FR-010) : format commun {@link CsvWriter} (BOM, « ; », CRLF, anti-formule). */
public final class ReportCsv {

    private ReportCsv() {}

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
                .line(List.of("Dépenses à valider (exclues)", Integer.toString(r.pendingExpenses())));
        if (r.pendingDates().count() > 0) {
            csv.line(List.of(
                    "Versements à date à confirmer (inclus)",
                    Integer.toString(r.pendingDates().count()),
                    Long.toString(r.pendingDates().amount())));
        }
        csv.line(List.of());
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
}
