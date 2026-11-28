package mr.cjd.site.content.web.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.PublicationStatus;

/** Une actualité vue par le backoffice : version de travail, état et traces (contracts/news-api.yaml). */
public record NewsAdmin(
        UUID id,
        int version,
        PublicationStatus status,
        String slug,
        boolean slugLocked,
        boolean hasDraft,
        NewsInput working,
        Cover cover,
        Instant scheduledFor,
        Instant publishedAt,
        String author,
        String updatedBy,
        Instant updatedAt,
        List<String> emptyArFields) {

    /** Vignette de la couverture de travail et sa description française ({@code null} si vide). */
    public record Cover(String src, String alt) {}
}
