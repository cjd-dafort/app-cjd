package mr.cjd.site.reports.domain;

import java.time.LocalDate;
import java.util.List;

/** Bilan d'un exercice (US1, FR-003) : chiffres de la caisse mis en forme pour l'écran, le CSV et l'impression. */
public record AnnualReport(
        int year,
        String label,
        boolean closed,
        long income,
        long expense,
        long result,
        long available,
        LocalDate availableOn,
        List<AmountLine> incomeByCategory,
        List<AmountLine> expenseByCategory,
        List<Month> monthly,
        List<Account> accounts,
        Totals totals,
        int pendingExpenses,
        int transactionCount,
        /** Versements repris à dater, comptés dans ce bilan à une date provisoire (SPEC 038, FR-022). */
        PendingDates pendingDates) {

    public record PendingDates(int count, long amount) {}

    public record AmountLine(String label, long amount, int percent) {}

    public record Month(String month, long income, long expense) {}

    public record Account(String name, long opening, long inflow, long outflow, long closing, boolean active) {}

    /** Entrées et sorties hors transferts entre comptes. */
    public record Totals(long opening, long inflow, long outflow, long closing) {}

    public record YearOption(int year, String label, boolean closed) {}
}
