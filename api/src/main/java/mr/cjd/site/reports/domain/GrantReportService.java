package mr.cjd.site.reports.domain;

import java.time.Clock;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.cashbook.api.CashFigures;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.reports.infra.ReportCsv;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Rapport bailleur d'une subvention (US3) et journalisation de ses exports (FR-010). */
@Service
public class GrantReportService {

    private final GrantService grants;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    GrantReportService(GrantService grants, ApplicationEventPublisher events, Clock clock) {
        this.grants = grants;
        this.events = events;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public GrantReport report(UUID grantId) {
        var view = grants.view(grantId);
        var allocated = grants.allocated(grantId);
        var lines = allocated.stream()
                .map(t -> new GrantReport.Line(
                        t.id(),
                        t.date(),
                        t.type(),
                        t.label(),
                        t.categoryFr(),
                        t.amount(),
                        t.status(),
                        t.counted(),
                        GrantReport.receiptReference(t.receiptId())))
                .toList();
        return new GrantReport(view, lines, expensesByCategory(allocated));
    }

    /** Dépenses qui comptent, par catégorie, de la plus forte à la plus faible ; parts en pour cent (somme = 100). */
    static List<AnnualReport.AmountLine> expensesByCategory(List<CashFigures.TransactionLine> allocated) {
        var totals = new LinkedHashMap<String, Long>();
        for (var t : allocated) {
            if (t.counted() && "EXPENSE".equals(t.type())) {
                totals.merge(t.categoryFr() == null ? "Sans catégorie" : t.categoryFr(), t.amount(), Long::sum);
            }
        }
        var sorted = totals.entrySet().stream()
                .sorted((a, b) -> Long.compare(b.getValue(), a.getValue()))
                .toList();
        var percents =
                Shares.of(sorted.stream().map(java.util.Map.Entry::getValue).toList());
        var result = new ArrayList<AnnualReport.AmountLine>(sorted.size());
        for (int i = 0; i < sorted.size(); i++) {
            result.add(new AnnualReport.AmountLine(
                    sorted.get(i).getKey(), sorted.get(i).getValue(), percents.get(i)));
        }
        return result;
    }

    /** Rapport en CSV (US3.2), inscrit au journal d'activité dans la même transaction. */
    @Transactional
    public byte[] exportCsv(UUID grantId, UUID actor) {
        var report = report(grantId);
        var grant = report.grant().grant();
        logExport(
                actor,
                "GRANT",
                grantId.toString(),
                "Rapport de subvention exporté (CSV) : " + grant.getFunder() + " · " + grant.getTitle());
        return ReportCsv.grant(report);
    }

    /**
     * Inscrit un export au journal d'activité (type « GRANT » ou « REPORT », identifiant, libellé). À appeler dans une
     * transaction : le journal s'écrit avant le commit.
     */
    public void logExport(UUID actor, String type, String contentId, String label) {
        events.publishEvent(new ActivityPerformed(actor, "report.exported", type, contentId, label, clock.instant()));
    }
}
