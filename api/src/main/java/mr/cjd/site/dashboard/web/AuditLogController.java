package mr.cjd.site.dashboard.web;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.dashboard.domain.AuditLogFilter;
import mr.cjd.site.dashboard.domain.AuditLogService;
import mr.cjd.site.dashboard.domain.AuditLogService.AuditLogPage;
import mr.cjd.site.dashboard.domain.AuditLogService.Author;
import mr.cjd.site.dashboard.domain.AuditLogService.ExportFormat;
import mr.cjd.site.dashboard.domain.AuditLogService.Filters;
import mr.cjd.site.dashboard.domain.AuditLogSort;
import mr.cjd.site.dashboard.domain.AuditLogTab;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Journal d'activité (SPEC 011 FR-003, SPEC 011.1) : administrateurs seulement, aucune route d'écriture. */
@RestController
@RequestMapping("/api/admin/audit-log")
@PreAuthorize("hasRole('ADMIN')")
class AuditLogController {

    static final int MAX_SIZE = 100;

    private static final MediaType XLSX =
            MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

    private final AuditLogService auditLog;

    AuditLogController(AuditLogService auditLog) {
        this.auditLog = auditLog;
    }

    @GetMapping
    AuditLogPage list(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID userId,
            @RequestParam(defaultValue = "false") boolean automatic,
            @RequestParam(required = false) String domain,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "ALL") AuditLogTab tab,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) String direction,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return auditLog.page(
                AuditLogFilter.of(from, to, userId, automatic, domain, q),
                tab,
                AuditLogSort.parse(sort, direction),
                Math.max(page, 0),
                Math.clamp(size, 1, MAX_SIZE));
    }

    /** Filtres de l'écran, tels que les corps d'export les reçoivent. */
    record FilterInput(
            LocalDate from, LocalDate to, UUID userId, Boolean automatic, String domain, String q, AuditLogTab tab) {}

    /** {@code ids} absent : tout le résultat filtré. */
    record ExportInput(FilterInput filter, String sort, String direction, Set<Long> ids) {}

    record Ids(List<Long> ids) {}

    @GetMapping("/ids")
    Ids ids(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID userId,
            @RequestParam(defaultValue = "false") boolean automatic,
            @RequestParam(required = false) String domain,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "ALL") AuditLogTab tab,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) String direction) {
        return new Ids(auditLog.ids(
                AuditLogFilter.of(from, to, userId, automatic, domain, q), tab, AuditLogSort.parse(sort, direction)));
    }

    @PostMapping("/export.xlsx")
    ResponseEntity<byte[]> workbook(@RequestBody ExportInput input, @AuthenticationPrincipal CurrentUser actor) {
        return file(input, ExportFormat.EXCEL, XLSX, actor);
    }

    @PostMapping("/export.pdf")
    ResponseEntity<byte[]> pdf(@RequestBody ExportInput input, @AuthenticationPrincipal CurrentUser actor) {
        return file(input, ExportFormat.PDF, MediaType.APPLICATION_PDF, actor);
    }

    private ResponseEntity<byte[]> file(ExportInput input, ExportFormat format, MediaType type, CurrentUser actor) {
        var f = input.filter() == null ? new FilterInput(null, null, null, null, null, null, null) : input.filter();
        var file = auditLog.export(
                AuditLogFilter.of(f.from(), f.to(), f.userId(), Boolean.TRUE.equals(f.automatic()), f.domain(), f.q()),
                f.tab() == null ? AuditLogTab.ALL : f.tab(),
                AuditLogSort.parse(input.sort(), input.direction()),
                input.ids(),
                format,
                actor.id());
        return ResponseEntity.ok()
                .contentType(type)
                .cacheControl(CacheControl.noStore().cachePrivate())
                .header("X-Content-Type-Options", "nosniff")
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename(file.fileName())
                                .build()
                                .toString())
                .body(file.content());
    }

    /** Choix des filtres et durées de conservation affichées en bas de l'écran. */
    @GetMapping("/filters")
    Filters filters() {
        return auditLog.filters();
    }

    /** Conservée pour la version précédente du backoffice ; remplacée par {@code /filters}. */
    @GetMapping("/authors")
    List<Author> authors() {
        return auditLog.authors();
    }

    @GetMapping("/export.csv")
    ResponseEntity<byte[]> export(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID userId,
            @RequestParam(defaultValue = "false") boolean automatic,
            @RequestParam(required = false) String domain,
            @RequestParam(required = false) String q,
            @AuthenticationPrincipal CurrentUser actor) {
        var file = auditLog.export(AuditLogFilter.of(from, to, userId, automatic, domain, q), actor.id());
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename(file.fileName())
                                .build()
                                .toString())
                .body(file.content());
    }
}
