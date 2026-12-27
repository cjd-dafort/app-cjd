package mr.cjd.site.reports.web;

import java.util.List;
import java.util.Map;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.cashbook.api.CashFigures;
import mr.cjd.site.reports.domain.AnnualReportService;
import mr.cjd.site.reports.domain.TransparencyService;
import mr.cjd.site.reports.web.dto.TransparencyDtos;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Synthèse de transparence (US6) : lecture ADMIN et TREASURER ; écriture, aperçu et publication ADMIN seulement. */
@RestController
@RequestMapping("/api/admin/transparency")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class TransparencyAdminController {

    record VersionOnly(Integer version) {}

    record Publication(Integer version, String figuresToken) {}

    private final TransparencyService service;
    private final AnnualReportService years;
    private final CashFigures figures;

    TransparencyAdminController(TransparencyService service, AnnualReportService years, CashFigures figures) {
        this.service = service;
        this.years = years;
        this.figures = figures;
    }

    @GetMapping
    List<TransparencyService.Status> statuses() {
        return service.statuses();
    }

    @GetMapping("/{year}")
    TransparencyDtos.Editor editor(@PathVariable int year) {
        var fiscalYear = years.year(year);
        return dto(service.editor(fiscalYear), fiscalYear);
    }

    @PutMapping("/{year}")
    @PreAuthorize("hasRole('ADMIN')")
    TransparencyDtos.Editor save(
            @PathVariable int year,
            @RequestBody TransparencyDtos.DraftInput input,
            @AuthenticationPrincipal CurrentUser actor) {
        var fiscalYear = years.year(year);
        return dto(service.save(fiscalYear, input.toDraft(), input.version(), actor.id()), fiscalYear);
    }

    @PostMapping("/{year}/preview")
    @PreAuthorize("hasRole('ADMIN')")
    Map<String, Object> preview(@PathVariable int year) {
        return service.preview(years.year(year));
    }

    @PostMapping("/{year}/publish")
    @PreAuthorize("hasRole('ADMIN')")
    TransparencyDtos.Editor publish(
            @PathVariable int year, @RequestBody Publication body, @AuthenticationPrincipal CurrentUser actor) {
        var fiscalYear = years.year(year);
        return dto(service.publish(fiscalYear, body.version(), body.figuresToken(), actor.id()), fiscalYear);
    }

    @PostMapping("/{year}/unpublish")
    @PreAuthorize("hasRole('ADMIN')")
    TransparencyDtos.Editor unpublish(
            @PathVariable int year, @RequestBody VersionOnly body, @AuthenticationPrincipal CurrentUser actor) {
        var fiscalYear = years.year(year);
        return dto(service.unpublish(fiscalYear, body.version(), actor.id()), fiscalYear);
    }

    private TransparencyDtos.Editor dto(TransparencyService.Editor editor, mr.cjd.site.cashbook.api.FiscalYear year) {
        var categories = figures.expenseCategories().stream()
                .map(c -> new TransparencyDtos.Category(c.id(), c.nameFr(), c.active()))
                .toList();
        return TransparencyDtos.Editor.of(editor, categories, service.candidateFunders(year));
    }
}
