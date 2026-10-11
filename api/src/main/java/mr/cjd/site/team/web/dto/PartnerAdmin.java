package mr.cjd.site.team.web.dto;

import java.time.Instant;
import java.util.UUID;

public record PartnerAdmin(
        UUID id,
        int version,
        String name,
        UUID logoId,
        String logoSrc,
        String link,
        boolean visible,
        int position,
        String updatedBy,
        Instant updatedAt) {}
