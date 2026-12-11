package mr.cjd.site.reports.web;

import java.util.List;
import mr.cjd.site.reports.domain.AnnualReport;
import mr.cjd.site.reports.domain.AnnualReportService;
import org.springframework.security.access.prepost.PreAuthorize;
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

    ReportController(AnnualReportService annual) {
        this.annual = annual;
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
