package mr.cjd.site.team.web.dto;

import jakarta.validation.constraints.NotNull;
import mr.cjd.site.team.domain.BoardMember;

public record StatusRequest(
        @NotNull(message = "Le statut est obligatoire") BoardMember.Status status,
        @NotNull(message = "La version est obligatoire") Integer version) {}
