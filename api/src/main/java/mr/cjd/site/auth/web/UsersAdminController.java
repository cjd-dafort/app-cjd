package mr.cjd.site.auth.web;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.auth.domain.UserExportService;
import mr.cjd.site.auth.domain.UserExportService.Format;
import mr.cjd.site.auth.domain.UserManagementService;
import mr.cjd.site.auth.domain.UserStatus;
import mr.cjd.site.auth.web.dto.Invitation;
import mr.cjd.site.auth.web.dto.UserDto;
import mr.cjd.site.auth.web.dto.UserUpdate;
import mr.cjd.site.common.ApiError;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Gestion des utilisateurs, réservée aux administrateurs (contrat : contracts/auth-api.yaml). */
@RestController
@RequestMapping("/api/admin/users")
@PreAuthorize("hasRole('ADMIN')")
class UsersAdminController {

    private final UserManagementService management;
    private final UserExportService exports;

    UsersAdminController(UserManagementService management, UserExportService exports) {
        this.management = management;
        this.exports = exports;
    }

    /** {@code ids} absent : tous les comptes. */
    record ExportInput(List<UUID> ids) {}

    @PostMapping("/export.xlsx")
    ResponseEntity<byte[]> workbook(@RequestBody ExportInput input, @AuthenticationPrincipal CurrentUser actor) {
        return ExportResponses.of(exports.accounts(input.ids(), Format.EXCEL, actor.id()), Format.EXCEL);
    }

    @PostMapping("/export.pdf")
    ResponseEntity<byte[]> pdf(@RequestBody ExportInput input, @AuthenticationPrincipal CurrentUser actor) {
        return ExportResponses.of(exports.accounts(input.ids(), Format.PDF, actor.id()), Format.PDF);
    }

    @GetMapping
    List<UserDto> list() {
        var listed = management.list();
        var expired = management.expiredInvitations(listed);
        return listed.stream()
                .map(u -> UserDto.since(u, expired.contains(u.getId())))
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    UserDto invite(@AuthenticationPrincipal CurrentUser actor, @Valid @RequestBody Invitation invitation) {
        return UserDto.since(management.invite(actor.id(), invitation.name(), invitation.email(), invitation.role()));
    }

    @PatchMapping("/{id}")
    UserDto update(
            @AuthenticationPrincipal CurrentUser actor, @PathVariable UUID id, @RequestBody UserUpdate modification) {
        if (modification.role() == null && modification.status() == null) {
            throw new ApiError(HttpStatus.BAD_REQUEST, "Requête invalide", "Indiquez le rôle ou le statut à modifier.");
        }
        if (modification.status() == UserStatus.INVITED) {
            throw new ApiError(
                    HttpStatus.BAD_REQUEST, "Requête invalide", "Le statut « Invité » ne peut pas être demandé.");
        }
        return UserDto.since(management.update(actor.id(), id, modification.role(), modification.status()));
    }

    @PostMapping("/{id}/invitation")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void returnInvitation(@AuthenticationPrincipal CurrentUser actor, @PathVariable UUID id) {
        management.returnInvitation(actor.id(), id);
    }

    /** Ferme toutes les sessions du compte ; si c'est le sien, l'administrateur est déconnecté (SPEC 001.3). */
    @DeleteMapping("/{id}/sessions")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void revokeSessions(@AuthenticationPrincipal CurrentUser actor, @PathVariable UUID id) {
        management.revokeSessions(actor.id(), id);
    }
}
