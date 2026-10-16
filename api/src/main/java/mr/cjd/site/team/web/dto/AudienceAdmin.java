package mr.cjd.site.team.web.dto;

import java.time.Instant;

public record AudienceAdmin(
        String key,
        int version,
        AudienceInput.Text title,
        AudienceInput.Text text,
        int missingArabicFields,
        String updatedBy,
        Instant updatedAt) {}
