package mr.cjd.site.team.web.dto;

import java.time.Instant;
import java.util.UUID;
import mr.cjd.site.team.domain.BoardMember;

/** Un membre vu par le backoffice. */
public record BoardMemberAdmin(
        UUID id,
        int version,
        String name,
        BoardMemberInput.RoleText role,
        UUID portraitId,
        String portraitSrc,
        BoardMember.Status status,
        int position,
        String updatedBy,
        Instant updatedAt,
        RegistryLink registryLink,
        String termYears) {

    /** Lien au registre (SPEC 007.1) ; {@code member} est nul sans lien, et toujours nul pour un non-administrateur. */
    public record RegistryLink(boolean linked, RegistryMember member) {}

    public record RegistryMember(UUID id, String name, String memberNumber) {}
}
