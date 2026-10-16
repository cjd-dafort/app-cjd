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
        Instant updatedAt) {}
