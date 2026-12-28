package mr.cjd.site.team.web;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.MemberNumbers;
import mr.cjd.site.team.domain.BoardMember;
import mr.cjd.site.team.domain.TeamExportService;
import mr.cjd.site.team.domain.TeamExportService.Format;
import mr.cjd.site.team.domain.TeamService;
import mr.cjd.site.team.web.dto.BoardMemberAdmin;
import mr.cjd.site.team.web.dto.BoardMemberInput;
import mr.cjd.site.team.web.dto.BulkStatusRequest;
import mr.cjd.site.team.web.dto.ExportInput;
import mr.cjd.site.team.web.dto.OrderRequest;
import mr.cjd.site.team.web.dto.StatusRequest;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Membres du bureau, pour les administrateurs et les éditeurs (contrat : contracts/team-api.yaml). */
@RestController
@RequestMapping("/api/admin/board-members")
@PreAuthorize("hasAnyRole('ADMIN', 'EDITOR')")
class BoardMemberAdminController {

    private final TeamService service;
    private final TeamExportService exports;

    BoardMemberAdminController(TeamService service, TeamExportService exports) {
        this.service = service;
        this.exports = exports;
    }

    @GetMapping
    List<BoardMemberAdmin> list(
            @RequestParam(defaultValue = "ACTIVE") BoardMember.Status status,
            @AuthenticationPrincipal CurrentUser actor) {
        return service.members(status).stream().map(m -> view(m, actor)).toList();
    }

    @GetMapping("/{id}")
    BoardMemberAdmin read(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser actor) {
        return view(service.member(id), actor);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    BoardMemberAdmin create(@RequestBody BoardMemberInput input, @AuthenticationPrincipal CurrentUser actor) {
        requireLinkAllowed(input, actor);
        return view(
                service.createMember(
                        input.name(),
                        input.roleFr(),
                        input.roleAr(),
                        input.portraitId(),
                        input.termYears(),
                        input.registryLink(),
                        input.status(),
                        actor.id()),
                actor);
    }

    @PutMapping("/{id}")
    BoardMemberAdmin edit(
            @PathVariable UUID id, @RequestBody BoardMemberInput input, @AuthenticationPrincipal CurrentUser actor) {
        requireLinkAllowed(input, actor);
        return view(
                service.editMember(
                        id,
                        version(input.version()),
                        input.name(),
                        input.roleFr(),
                        input.roleAr(),
                        input.portraitId(),
                        input.termYears(),
                        input.status(),
                        input.registryLink(),
                        actor.id()),
                actor);
    }

    @PutMapping("/status")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void bulkStatus(@Valid @RequestBody BulkStatusRequest request, @AuthenticationPrincipal CurrentUser actor) {
        service.changeMembersStatus(
                request.items().stream()
                        .map(i -> new TeamService.VersionedId(i.id(), i.version()))
                        .toList(),
                request.status(),
                request.order(),
                actor.id());
    }

    @PostMapping("/export.xlsx")
    ResponseEntity<byte[]> workbook(@Valid @RequestBody ExportInput input, @AuthenticationPrincipal CurrentUser actor) {
        return TeamExportResponses.of(exports.members(input.ids(), Format.EXCEL, actor.id()), Format.EXCEL);
    }

    @PostMapping("/export.pdf")
    ResponseEntity<byte[]> pdf(@Valid @RequestBody ExportInput input, @AuthenticationPrincipal CurrentUser actor) {
        return TeamExportResponses.of(exports.members(input.ids(), Format.PDF, actor.id()), Format.PDF);
    }

    @PutMapping("/{id}/status")
    BoardMemberAdmin status(
            @PathVariable UUID id,
            @Valid @RequestBody StatusRequest request,
            @AuthenticationPrincipal CurrentUser actor) {
        return view(service.changeMemberStatus(id, request.version(), request.status(), actor.id()), actor);
    }

    @PutMapping("/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void order(@Valid @RequestBody OrderRequest request, @AuthenticationPrincipal CurrentUser actor) {
        service.reorderMembers(request.ids(), actor.id());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser actor) {
        service.deleteMember(id, actor.id());
    }

    /** Le registre est réservé (SPEC 014) : un éditeur ne peut ni voir ni changer la fiche liée (SPEC 007.1, FR-006). */
    private static void requireLinkAllowed(BoardMemberInput input, CurrentUser actor) {
        if (input.registryLink() != null && !actor.admin()) {
            throw new ApiError(
                    HttpStatus.FORBIDDEN,
                    "Accès refusé",
                    "Seul un administrateur peut relier un membre du bureau à sa fiche du registre.");
        }
    }

    private BoardMemberAdmin.RegistryLink registryLink(BoardMember m, CurrentUser actor) {
        var member = actor.admin()
                ? service.registryMember(m)
                        .map(r -> new BoardMemberAdmin.RegistryMember(
                                r.id(), r.name(), MemberNumbers.format(r.memberNumber())))
                        .orElse(null)
                : null;
        return new BoardMemberAdmin.RegistryLink(m.getRegistryMemberId() != null, member);
    }

    private BoardMemberAdmin view(BoardMember m, CurrentUser actor) {
        var thumbnail = service.thumbnail(m.getPortraitId());
        return new BoardMemberAdmin(
                m.getId(),
                m.getVersion(),
                m.getName(),
                new BoardMemberInput.RoleText(m.getRoleFr(), m.getRoleAr()),
                m.getPortraitId(),
                thumbnail == null ? null : thumbnail.src(),
                m.getStatus(),
                m.getPosition(),
                service.authorName(m.getUpdatedBy()),
                m.getUpdatedAt(),
                registryLink(m, actor),
                m.getTermYears());
    }

    static int version(Integer version) {
        if (version == null) {
            throw new ApiError(HttpStatus.UNPROCESSABLE_CONTENT, "Saisie invalide", "La version est obligatoire.");
        }
        return version;
    }
}
