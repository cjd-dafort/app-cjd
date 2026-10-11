package mr.cjd.site.content.web.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.PublicationStatus;

/** Une action vue par le backoffice : version de travail, état et traces (contracts/actions-api.yaml). */
public record ActionAdmin(
        UUID id,
        int version,
        PublicationStatus status,
        ActionInput working,
        Photo photo,
        String updatedBy,
        Instant updatedAt,
        Instant publishedAt,
        List<String> emptyArFields,
        Completeness completeness) {

    /** Vignette de la photo de travail et sa description française ({@code null} si vide). */
    public record Photo(String src, String alt) {}

    public record Completeness(int filled, int total) {}
}
