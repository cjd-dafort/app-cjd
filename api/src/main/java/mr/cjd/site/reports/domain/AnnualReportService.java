package mr.cjd.site.reports.domain;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.TreeSet;
import java.util.UUID;
import mr.cjd.site.cashbook.api.CashFigures;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.reports.infra.ReportCsv;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Bilan d'exercice (US1) à partir des chiffres de la caisse ; aucune écriture. */
@Service
public class AnnualReportService {

    private final CashFigures figures;
    private final Clock clock;
    private final ExportLog exports;

    AnnualReportService(CashFigures figures, Clock clock, ExportLog exports) {
        this.figures = figures;
        this.clock = clock;
        this.exports = exports;
    }

    /** Bilan en CSV (US5), mêmes chiffres que l'écran, inscrit au journal d'activité avec l'exercice. */
    @Transactional
    public byte[] exportCsv(FiscalYear year, UUID actor) {
        var report = annual(year);
        exports.exported(
                actor,
                "ANNUAL_REPORT",
                String.valueOf(year.start()),
                "Bilan de l'exercice " + year.label() + " exporté (CSV)",
                "Bilan annuel · exercice " + year.label() + " · CSV");
        return ReportCsv.annual(report);
    }

    public LocalDate today() {
        return LocalDate.now(clock);
    }

    public FiscalYear currentYear() {
        return FiscalYear.of(today());
    }

    /** Exercices ayant des opérations, plus l'exercice en cours, du plus récent au plus ancien. */
    public List<AnnualReport.YearOption> years() {
        var starts = new TreeSet<Integer>(java.util.Comparator.reverseOrder());
        starts.add(currentYear().start());
        figures.years().forEach(y -> starts.add(y.start()));
        var today = today();
        return starts.stream()
                .filter(s -> s <= currentYear().start())
                .map(s -> new AnnualReport.YearOption(
                        s, new FiscalYear(s).label(), today.isAfter(new FiscalYear(s).lastDay())))
                .toList();
    }

    /** Exercice demandé, refusé s'il est absent, invraisemblable ou pas encore commencé. */
    public FiscalYear year(Integer start) {
        if (start == null) {
            throw ReportErrors.field("year", "Choisissez un exercice");
        }
        if (start < 2000 || start > currentYear().start()) {
            throw ReportErrors.field("year", "Cet exercice n'a pas encore commencé");
        }
        return new FiscalYear(start);
    }

    public AnnualReport annual(FiscalYear year) {
        var today = today();
        var data = figures.year(year, today);
        var accounts = data.accounts().stream()
                .map(a -> new AnnualReport.Account(
                        a.name(), a.opening(), a.inflow(), a.outflow(), a.closing(), a.active()))
                .toList();
        var totals = new AnnualReport.Totals(
                data.accounts().stream()
                        .mapToLong(CashFigures.AccountYear::opening)
                        .sum(),
                data.inflowWithoutTransfers(),
                data.outflowWithoutTransfers(),
                data.available());
        return new AnnualReport(
                year.start(),
                year.label(),
                today.isAfter(year.lastDay()),
                data.income(),
                data.expense(),
                data.result(),
                data.available(),
                data.availableOn(),
                lines(data.incomeByCategory()),
                lines(data.expenseByCategory()),
                data.monthly().stream()
                        .map(m -> new AnnualReport.Month(m.month(), m.income(), m.expense()))
                        .toList(),
                accounts,
                totals,
                data.pendingExpenses(),
                data.transactionCount());
    }

    static List<AnnualReport.AmountLine> lines(List<CashFigures.CategoryAmount> amounts) {
        var percents = Shares.of(
                amounts.stream().map(CashFigures.CategoryAmount::amount).toList());
        var result = new ArrayList<AnnualReport.AmountLine>(amounts.size());
        for (int i = 0; i < amounts.size(); i++) {
            result.add(new AnnualReport.AmountLine(
                    amounts.get(i).nameFr(), amounts.get(i).amount(), percents.get(i)));
        }
        return result;
    }
}
