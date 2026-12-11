package mr.cjd.site.dashboard.web;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.dashboard.domain.DashboardService;
import mr.cjd.site.dashboard.domain.DashboardService.AuditLogPage;
import mr.cjd.site.dashboard.domain.DashboardService.Author;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Journal d'activité complet (SPEC 011, FR-003) : administrateurs seulement. */
@RestController
@RequestMapping("/api/admin/audit-log")
@PreAuthorize("hasRole('ADMIN')")
class AuditLogController {

    static final int MAX_SIZE = 100;

    private final DashboardService dashboard;

    AuditLogController(DashboardService dashboard) {
        this.dashboard = dashboard;
    }

    @GetMapping
    AuditLogPage list(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID userId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return dashboard.auditLog(from, to, userId, Math.max(page, 0), Math.clamp(size, 1, MAX_SIZE));
    }

    @GetMapping("/authors")
    List<Author> authors() {
        return dashboard.authors();
    }
}
