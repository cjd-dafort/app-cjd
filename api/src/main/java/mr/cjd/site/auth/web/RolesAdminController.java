package mr.cjd.site.auth.web;

import java.util.List;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.auth.domain.RolePermissionCatalog;
import mr.cjd.site.auth.domain.UserExportService;
import mr.cjd.site.auth.domain.UserExportService.Format;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Matrice des rôles en lecture seule, réservée aux administrateurs (SPEC 001.4). */
@RestController
@RequestMapping("/api/admin/roles")
@PreAuthorize("hasRole('ADMIN')")
class RolesAdminController {

    private final UserExportService exports;

    RolesAdminController(UserExportService exports) {
        this.exports = exports;
    }

    /** {@code keys} absent : toutes les permissions. */
    record ExportInput(List<String> keys) {}

    @GetMapping
    List<RolePermissionCatalog.Permission> list() {
        return RolePermissionCatalog.all();
    }

    @PostMapping("/export.xlsx")
    ResponseEntity<byte[]> workbook(@RequestBody ExportInput input, @AuthenticationPrincipal CurrentUser actor) {
        return ExportResponses.of(exports.permissions(input.keys(), Format.EXCEL, actor.id()), Format.EXCEL);
    }

    @PostMapping("/export.pdf")
    ResponseEntity<byte[]> pdf(@RequestBody ExportInput input, @AuthenticationPrincipal CurrentUser actor) {
        return ExportResponses.of(exports.permissions(input.keys(), Format.PDF, actor.id()), Format.PDF);
    }
}
