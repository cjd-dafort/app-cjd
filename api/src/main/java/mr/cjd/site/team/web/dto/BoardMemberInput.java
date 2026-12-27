package mr.cjd.site.team.web.dto;

import java.util.UUID;
import mr.cjd.site.team.domain.BoardMember;
import mr.cjd.site.team.domain.TeamService.RegistryLinkChange;

/**
 * Saisie d'un membre (contracts/team-api.yaml, complété par contracts/board-member-api.yaml de la SPEC 007.1).
 * {@code version} est absente à la création ; {@code status} et {@code registryLink} absents = inchangés, et le lien est
 * réservé aux administrateurs. Règles : {@code TeamValidation}.
 */
public record BoardMemberInput(
        Integer version,
        String name,
        RoleText role,
        UUID portraitId,
        BoardMember.Status status,
        RegistryLinkChange registryLink,
        String termYears) {

    public record RoleText(String fr, String ar) {}

    public String roleFr() {
        return role == null ? null : role.fr();
    }

    public String roleAr() {
        return role == null ? null : role.ar();
    }
}
