package mr.cjd.site.reports.domain;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.cashbook.api.CashFigures;
import mr.cjd.site.common.Language;
import mr.cjd.site.reports.infra.GrantReportPdf;
import mr.cjd.site.reports.infra.GrantReportWorkbook;
import mr.cjd.site.settings.api.SettingsApi;
import mr.cjd.site.team.api.TeamApi;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Rapport bailleur d'une subvention (US3) et journalisation de ses exports (FR-010). */
@Service
public class GrantReportService {

    /** Valeur absente des paramètres (constitution, principe V). */
    private static final String MISSING = "[À CONFIRMER]";

    private final GrantService grants;
    private final ExportLog exports;
    private final GrantReportPdf pdf;
    private final SettingsApi settings;
    private final TeamApi team;
    private final Clock clock;

    GrantReportService(
            GrantService grants,
            ExportLog exports,
            GrantReportPdf pdf,
            SettingsApi settings,
            TeamApi team,
            Clock clock) {
        this.grants = grants;
        this.exports = exports;
        this.pdf = pdf;
        this.settings = settings;
        this.team = team;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public GrantReport report(UUID grantId) {
        var view = grants.view(grantId);
        var allocated = grants.allocated(grantId);
        var lines = new ArrayList<GrantReport.Line>(allocated.size());
        int receipts = 0;
        for (var t : allocated) {
            boolean numbered = t.receiptId() != null && "EXPENSE".equals(t.type());
            lines.add(new GrantReport.Line(
                    t.id(),
                    t.date(),
                    t.type(),
                    t.label(),
                    t.categoryFr(),
                    t.amount(),
                    t.status(),
                    t.counted(),
                    GrantReport.receiptReference(t.receiptId()),
                    t.receiptId(),
                    numbered ? "J-%02d".formatted(++receipts) : null,
                    t.receiptContentType()));
        }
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

    /** Rapport à remettre au bailleur, en PDF (SPEC 015.1, US4-1). */
    @Transactional
    public byte[] exportPdf(UUID grantId, UUID actor) {
        var report = report(grantId);
        var partnerId = report.grant().grant().getPartnerId();
        var club = settings.publicItem(Language.FR).settings().get("name");
        var content = pdf.render(new GrantReportPdf.Print(
                report,
                club == null || club.value() == null || club.value().isBlank() ? MISSING : club.value(),
                settings.logoPng().orElse(null),
                partnerId == null ? null : team.partnerLogo(partnerId).orElse(null),
                LocalDate.now(clock)));
        log(report, "PDF", actor);
        return content;
    }

    /** Les mêmes chiffres et opérations en classeur (SPEC 015.1, US4-2). */
    @Transactional
    public byte[] exportWorkbook(UUID grantId, UUID actor) {
        var report = report(grantId);
        var content = GrantReportWorkbook.render(report, LocalDate.now(clock));
        log(report, "Excel", actor);
        return content;
    }

    /** Inscrit l'export au journal dans la transaction de sa production : pas de fichier sans trace, ni l'inverse. */
    private void log(GrantReport report, String format, UUID actor) {
        var grant = report.grant().grant();
        exports.exported(
                actor,
                "GRANT",
                grant.getId().toString(),
                "Rapport de subvention exporté (" + format + ") : " + grant.getFunder() + " · " + grant.getTitle(),
                "Rapport de subvention · " + grant.getFunder() + " · " + grant.getTitle() + " · " + format);
    }
}
