package mr.cjd.site.content.web;

import jakarta.validation.Valid;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.content.domain.About;
import mr.cjd.site.content.domain.AboutService;
import mr.cjd.site.content.web.dto.AboutAdmin;
import mr.cjd.site.content.web.dto.AboutInput;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** « Qui sommes-nous » : lecture ADMIN + EDITOR, écriture ADMIN, publication immédiate (R-03, R-13). */
@RestController
@RequestMapping("/api/admin/about")
@PreAuthorize("hasAnyRole('ADMIN', 'EDITOR')")
class AboutAdminController {

    private final AboutService service;

    AboutAdminController(AboutService service) {
        this.service = service;
    }

    @GetMapping
    AboutAdmin read() {
        return view(service.read());
    }

    @PutMapping
    @PreAuthorize("hasRole('ADMIN')")
    AboutAdmin edit(@Valid @RequestBody AboutInput input, @AuthenticationPrincipal CurrentUser actor) {
        return view(service.edit(input.version(), input.raw(), actor.id()));
    }

    private AboutAdmin view(About a) {
        return new AboutAdmin(
                a.getVersion(),
                new AboutInput.Text(a.getTitleFr(), a.getTitleAr()),
                new AboutInput.Text(a.getPresentationFr(), a.getPresentationAr()),
                new AboutInput.Text(a.getVisionFr(), a.getVisionAr()),
                new AboutInput.Text(a.getActionAreaFr(), a.getActionAreaAr()),
                a.getMissions().stream()
                        .map(m -> new AboutInput.Mission(new AboutInput.Text(m.getLabelFr(), m.getLabelAr())))
                        .toList(),
                a.missingArabicFields(),
                service.authorName(a.getUpdatedBy()),
                a.getUpdatedAt());
    }
}
