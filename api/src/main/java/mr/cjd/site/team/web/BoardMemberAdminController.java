package mr.cjd.site.team.web;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.team.domain.BoardMember;
import mr.cjd.site.team.domain.TeamService;
import mr.cjd.site.team.web.dto.BoardMemberAdmin;
import mr.cjd.site.team.web.dto.BoardMemberInput;
import mr.cjd.site.team.web.dto.OrderRequest;
import mr.cjd.site.team.web.dto.StatusRequest;
import org.springframework.http.HttpStatus;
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

    BoardMemberAdminController(TeamService service) {
        this.service = service;
    }

    @GetMapping
    List<BoardMemberAdmin> list(@RequestParam(defaultValue = "ACTIVE") BoardMember.Status status) {
        return service.members(status).stream().map(this::view).toList();
    }

    @GetMapping("/{id}")
    BoardMemberAdmin read(@PathVariable UUID id) {
        return view(service.member(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    BoardMemberAdmin create(@RequestBody BoardMemberInput input, @AuthenticationPrincipal CurrentUser actor) {
        return view(service.createMember(input.name(), input.roleFr(), input.roleAr(), input.portraitId(), actor.id()));
    }

    @PutMapping("/{id}")
    BoardMemberAdmin edit(
            @PathVariable UUID id, @RequestBody BoardMemberInput input, @AuthenticationPrincipal CurrentUser actor) {
        return view(service.editMember(
                id,
                version(input.version()),
                input.name(),
                input.roleFr(),
                input.roleAr(),
                input.portraitId(),
                actor.id()));
    }

    @PutMapping("/{id}/status")
    BoardMemberAdmin status(
            @PathVariable UUID id,
            @Valid @RequestBody StatusRequest request,
            @AuthenticationPrincipal CurrentUser actor) {
        return view(service.changeMemberStatus(id, request.version(), request.status(), actor.id()));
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

    private BoardMemberAdmin view(BoardMember m) {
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
                m.getUpdatedAt());
    }

    static int version(Integer version) {
        if (version == null) {
            throw new ApiError(HttpStatus.UNPROCESSABLE_CONTENT, "Saisie invalide", "La version est obligatoire.");
        }
        return version;
    }
}
