package mr.cjd.site.content.web.dto;

import java.time.Instant;
import java.util.List;
import mr.cjd.site.common.PublicationStatus;
import mr.cjd.site.content.domain.FindingsContent;

/**
 * Le constat tel que l'administrateur le voit (contracts/findings-api.yaml). Jamais l'entité. {@code working} est la
 * version de travail effective ; {@code emptyArFields} et {@code toConfirmCount} servent aux avertissements de
 * publication.
 */
public record FindingsAdmin(
        int version,
        PublicationStatus status,
        FindingsContent working,
        String updatedBy,
        Instant updatedAt,
        String publishedBy,
        Instant publishedAt,
        List<String> emptyArFields,
        int toConfirmCount) {}
