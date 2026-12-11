package mr.cjd.site.reports.web;

import java.util.List;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.reports.domain.AnnualReport;
import mr.cjd.site.reports.domain.AnnualReportService;
import mr.cjd.site.reports.domain.DuesReportService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Bilan d'exercice (US1) : ADMIN et TREASURER. */
@RestController
@RequestMapping("/api/admin/reports")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class ReportController {

    private final AnnualReportService annual;
    private final DuesReportService dues;

    ReportController(AnnualReportService annual, DuesReportService dues) {
        this.annual = annual;
        this.dues = dues;
    }

    /** Bilan de l'exercice en CSV (US5). */
    @GetMapping("/annual/export.csv")
    ResponseEntity<byte[]> annualCsv(
            @RequestParam(required = false) Integer year, @AuthenticationPrincipal CurrentUser actor) {
        var fiscalYear = annual.year(year);
        return Csv.attachment("bilan-" + fiscalYear.label() + ".csv", annual.exportCsv(fiscalYear, actor.id()));
    }

    /** État des cotisations (US4) : compteurs et totaux, jamais de nom. */
    @GetMapping("/dues")
    DuesReportService.DuesSummary dues(@RequestParam(required = false) Integer year) {
        return dues.summary(annual.year(year));
    }

    /** Version publique de l'état des cotisations en CSV (US4.2). */
    @GetMapping("/dues/export.csv")
    ResponseEntity<byte[]> duesCsv(
            @RequestParam(required = false) Integer year, @AuthenticationPrincipal CurrentUser actor) {
        var fiscalYear = annual.year(year);
        return Csv.attachment(
                "etat-cotisations-" + fiscalYear.label() + ".csv", dues.exportCsv(fiscalYear, actor.id()));
    }

    @GetMapping("/years")
    List<AnnualReport.YearOption> years() {
        return annual.years();
    }

    /** Le bilan est un enregistrement de valeurs calculées (aucune entité) : il sert directement de DTO. */
    @GetMapping("/annual")
    AnnualReport report(@RequestParam(required = false) Integer year) {
        return annual.annual(annual.year(year));
    }
}
