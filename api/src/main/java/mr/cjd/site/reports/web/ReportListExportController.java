package mr.cjd.site.reports.web;

import java.util.List;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.reports.domain.ReportListExportService;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Exports des listes des rapports (SPEC 015.3) : ADMIN et TREASURER. */
@RestController
@RequestMapping("/api/admin/reports")
@PreAuthorize("hasAnyRole('ADMIN', 'TREASURER')")
class ReportListExportController {

    private static final MediaType XLSX =
            new MediaType("application", "vnd.openxmlformats-officedocument.spreadsheetml.sheet");

    /** Lignes à écrire, dans l'ordre de l'écran. */
    record Rows(List<String> ids) {}

    private final ReportListExportService service;

    ReportListExportController(ReportListExportService service) {
        this.service = service;
    }

    @PostMapping("/{list}/export.{format}")
    ResponseEntity<byte[]> export(
            @PathVariable String list,
            @PathVariable String format,
            @RequestParam(required = false) Integer year,
            @RequestBody Rows body,
            @AuthenticationPrincipal CurrentUser actor) {
        var export = service.export(list, format, year, body.ids(), actor.id());
        return ResponseEntity.ok()
                .contentType(export.format() == ReportListExportService.Format.PDF ? MediaType.APPLICATION_PDF : XLSX)
                .cacheControl(CacheControl.noStore().cachePrivate())
                .header("X-Content-Type-Options", "nosniff")
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename(export.fileName())
                                .build()
                                .toString())
                .body(export.content());
    }
}
