package mr.cjd.site.dashboard.web;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.dashboard.domain.AuditLogFilter;
import mr.cjd.site.dashboard.domain.AuditLogService;
import mr.cjd.site.dashboard.domain.AuditLogService.AuditLogPage;
import mr.cjd.site.dashboard.domain.AuditLogService.Author;
import mr.cjd.site.dashboard.domain.AuditLogService.Filters;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Journal d'activité (SPEC 011 FR-003, SPEC 011.1) : administrateurs seulement, aucune route d'écriture. */
@RestController
@RequestMapping("/api/admin/audit-log")
@PreAuthorize("hasRole('ADMIN')")
class AuditLogController {

    static final int MAX_SIZE = 100;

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
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return auditLog.page(
                AuditLogFilter.of(from, to, userId, automatic, domain, q),
                Math.max(page, 0),
                Math.clamp(size, 1, MAX_SIZE));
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
