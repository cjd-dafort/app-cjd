package mr.cjd.site.team.web;

import jakarta.validation.Valid;
import java.util.List;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.team.domain.Audience;
import mr.cjd.site.team.domain.TeamService;
import mr.cjd.site.team.web.dto.AudienceAdmin;
import mr.cjd.site.team.web.dto.AudienceInput;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Les quatre publics « Devenir partenaire » : lecture ADMIN + EDITOR, écriture ADMIN (R-10). Aucune création ni suppression. */
@RestController
@RequestMapping("/api/admin/audiences")
@PreAuthorize("hasAnyRole('ADMIN', 'EDITOR')")
class AudienceAdminController {

    private final TeamService service;

    AudienceAdminController(TeamService service) {
        this.service = service;
    }

    @GetMapping
    List<AudienceAdmin> list() {
        return service.audiences().stream().map(this::view).toList();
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
