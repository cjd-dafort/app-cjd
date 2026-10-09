package mr.cjd.site.content.web.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.common.PublicationStatus;

/** L'accroche telle que l'éditeur la voit (contracts/accroche-api.yaml). Jamais l'entité. */
public record HeroAdmin(
        int version,
        PublicationStatus status,
        Working working,
        UUID publishedPhotoId,
        String updatedBy,
        Instant updatedAt,
        String publishedBy,
        Instant publishedAt,
        List<String> emptyArFields,
        Completeness arCompleteness) {

    /** Version de travail effective (brouillon, sinon version publiée). */
    public record Working(
            BilingualText title,
            BilingualText highlightedWord,
            BilingualText intro,
            BilingualText button1,
            BilingualText button2,
            UUID photoId) {}

    public record Completeness(int filled, int total) {}
}
