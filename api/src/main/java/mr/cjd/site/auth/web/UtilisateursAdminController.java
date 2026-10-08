package mr.cjd.site.auth.web;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.UtilisateurActuel;
import mr.cjd.site.auth.domaine.GestionUtilisateursService;
import mr.cjd.site.auth.domaine.StatutUtilisateur;
import mr.cjd.site.auth.web.dto.Invitation;
import mr.cjd.site.auth.web.dto.ModificationUtilisateur;
import mr.cjd.site.auth.web.dto.UtilisateurDto;
import mr.cjd.site.commun.ErreurApi;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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
@RequestMapping("/api/admin/utilisateurs")
@PreAuthorize("hasRole('ADMIN')")
class UtilisateursAdminController {

    private final GestionUtilisateursService gestion;

    UtilisateursAdminController(GestionUtilisateursService gestion) {
        this.gestion = gestion;
    }

    @GetMapping
    List<UtilisateurDto> lister() {
        return gestion.lister().stream().map(UtilisateurDto::depuis).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    UtilisateurDto inviter(
            @AuthenticationPrincipal UtilisateurActuel acteur, @Valid @RequestBody Invitation invitation) {
        return UtilisateurDto.depuis(
                gestion.inviter(acteur.id(), invitation.nom(), invitation.email(), invitation.role()));
    }

    @PatchMapping("/{id}")
    UtilisateurDto modifier(
            @AuthenticationPrincipal UtilisateurActuel acteur,
            @PathVariable UUID id,
            @RequestBody ModificationUtilisateur modification) {
        if (modification.role() == null && modification.statut() == null) {
            throw new ErreurApi(
                    HttpStatus.BAD_REQUEST, "Requête invalide", "Indiquez le rôle ou le statut à modifier.");
        }
        if (modification.statut() == StatutUtilisateur.INVITE) {
            throw new ErreurApi(
                    HttpStatus.BAD_REQUEST, "Requête invalide", "Le statut « Invité » ne peut pas être demandé.");
        }
        return UtilisateurDto.depuis(gestion.modifier(acteur.id(), id, modification.role(), modification.statut()));
    }

    @PostMapping("/{id}/invitation")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void renvoyerInvitation(@AuthenticationPrincipal UtilisateurActuel acteur, @PathVariable UUID id) {
        gestion.renvoyerInvitation(acteur.id(), id);
    }
}
