package mr.cjd.site.team.web;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import java.util.List;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.team.domain.Audience;
import mr.cjd.site.team.domain.TeamExportService;
import mr.cjd.site.team.domain.TeamExportService.Format;
import mr.cjd.site.team.domain.TeamService;
import mr.cjd.site.team.web.dto.AudienceAdmin;
import mr.cjd.site.team.web.dto.AudienceInput;
import mr.cjd.site.team.web.dto.AudienceOrderRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Les quatre publics « Devenir partenaire » : lecture ADMIN + EDITOR, écriture ADMIN (R-10). Aucune création ni suppression. */
@RestController
@RequestMapping("/api/admin/audiences")
@PreAuthorize("hasAnyRole('ADMIN', 'EDITOR')")
class AudienceAdminController {

    private final TeamService service;
    private final TeamExportService exports;

    AudienceAdminController(TeamService service, TeamExportService exports) {
        this.service = service;
        this.exports = exports;
    }

    @GetMapping
    List<AudienceAdmin> list() {
        return service.audiences().stream().map(this::view).toList();
    }

    record KeysInput(
            @Size(max = 4, message = "Liste trop longue") List<String> keys) {}

    /** Les éditeurs lisent les textes : ils peuvent les exporter. */
    @PostMapping("/export.xlsx")
    ResponseEntity<byte[]> workbook(@Valid @RequestBody KeysInput input, @AuthenticationPrincipal CurrentUser actor) {
        return TeamExportResponses.of(exports.audiences(input.keys(), Format.EXCEL, actor.id()), Format.EXCEL);
    }

    @PostMapping("/export.pdf")
    ResponseEntity<byte[]> pdf(@Valid @RequestBody KeysInput input, @AuthenticationPrincipal CurrentUser actor) {
        return TeamExportResponses.of(exports.audiences(input.keys(), Format.PDF, actor.id()), Format.PDF);
    }

    @PutMapping("/order")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void order(@Valid @RequestBody AudienceOrderRequest request, @AuthenticationPrincipal CurrentUser actor) {
        service.reorderAudiences(request.keys(), actor.id());
    }

    @PutMapping("/{key}")
    @PreAuthorize("hasRole('ADMIN')")
    AudienceAdmin edit(
            @PathVariable String key,
            @Valid @RequestBody AudienceInput input,
            @AuthenticationPrincipal CurrentUser actor) {
        return view(service.editAudience(
                key,
                input.version(),
                new TeamService.AudienceInput(input.titleFr(), input.titleAr(), input.textFr(), input.textAr()),
                actor.id()));
    }

    private AudienceAdmin view(Audience a) {
        return new AudienceAdmin(
                a.getKey(),
                a.getVersion(),
                new AudienceInput.Text(a.getTitleFr(), a.getTitleAr()),
                new AudienceInput.Text(a.getTextFr(), a.getTextAr()),
                a.missingArabicFields(),
                service.authorName(a.getUpdatedBy()),
                a.getUpdatedAt());
    }
}
