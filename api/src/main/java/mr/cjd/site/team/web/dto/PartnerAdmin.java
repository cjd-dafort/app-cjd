package mr.cjd.site.team.web.dto;

import java.time.Instant;
import java.util.List;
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
        Instant updatedAt,
        Funding funding) {

    /**
     * Subventions rattachées (SPEC 007.2). Les subventions sont réservées aux administrateurs et au trésorier : leurs
     * intitulés ne partent que vers un administrateur ; un éditeur sait seulement qu'il y en a.
     */
    public record Funding(boolean funded, List<String> grantTitles) {}
}
