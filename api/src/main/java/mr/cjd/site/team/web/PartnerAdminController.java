package mr.cjd.site.team.web;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.team.domain.Partner;
import mr.cjd.site.team.domain.TeamExportService;
import mr.cjd.site.team.domain.TeamExportService.Format;
import mr.cjd.site.team.domain.TeamService;
import mr.cjd.site.team.web.dto.ExportInput;
import mr.cjd.site.team.web.dto.OrderRequest;
import mr.cjd.site.team.web.dto.PartnerAdmin;
import mr.cjd.site.team.web.dto.PartnerInput;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Partenaires, pour les administrateurs et les éditeurs (contrat : contracts/team-api.yaml). */
@RestController
@RequestMapping("/api/admin/partners")
@PreAuthorize("hasAnyRole('ADMIN', 'EDITOR')")
class PartnerAdminController {

    private final TeamService service;
    private final TeamExportService exports;

    PartnerAdminController(TeamService service, TeamExportService exports) {
        this.service = service;
        this.exports = exports;
    }

    @GetMapping
    List<PartnerAdmin> list(@AuthenticationPrincipal CurrentUser actor) {
        return service.partners().stream().map(p -> view(p, actor)).toList();
    }

    @GetMapping("/{id}")
    PartnerAdmin read(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser actor) {
        return view(service.partner(id), actor);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    PartnerAdmin create(@RequestBody PartnerInput input, @AuthenticationPrincipal CurrentUser actor) {
        return view(
                service.createPartner(input.name(), input.logoId(), input.link(), input.visibleOrDefault(), actor.id()),
                actor);
    }

    @PutMapping("/{id}")
    PartnerAdmin edit(
            @PathVariable UUID id, @RequestBody PartnerInput input, @AuthenticationPrincipal CurrentUser actor) {
        return view(
                service.editPartner(
                        id,
                        BoardMemberAdminController.version(input.version()),
                        input.name(),
                        input.logoId(),
                        input.link(),
                        input.visibleOrDefault(),
                        actor.id()),
                actor);
    }

    @PostMapping("/export.xlsx")
    ResponseEntity<byte[]> workbook(@Valid @RequestBody ExportInput input, @AuthenticationPrincipal CurrentUser actor) {
        return TeamExportResponses.of(exports.partners(input.ids(), Format.EXCEL, actor.id()), Format.EXCEL);
    }

    @PostMapping("/export.pdf")
    ResponseEntity<byte[]> pdf(@Valid @RequestBody ExportInput input, @AuthenticationPrincipal CurrentUser actor) {
        return TeamExportResponses.of(exports.partners(input.ids(), Format.PDF, actor.id()), Format.PDF);
    }

    @PutMapping("/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void order(@Valid @RequestBody OrderRequest request, @AuthenticationPrincipal CurrentUser actor) {
        service.reorderPartners(request.ids(), actor.id());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser actor) {
        service.deletePartner(id, actor.id());
    }

    private PartnerAdmin view(Partner p, CurrentUser actor) {
        var thumbnail = service.thumbnail(p.getLogoId());
        var titles = service.grantTitles(p.getId());
        return new PartnerAdmin(
                p.getId(),
                p.getVersion(),
                p.getName(),
                p.getLogoId(),
                thumbnail == null ? null : thumbnail.src(),
                p.getLink(),
                p.isVisible(),
                p.getPosition(),
                service.authorName(p.getUpdatedBy()),
                p.getUpdatedAt(),
                new PartnerAdmin.Funding(!titles.isEmpty(), actor.admin() ? titles : List.of()));
    }
}
