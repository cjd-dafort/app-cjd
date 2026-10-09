package mr.cjd.site.media.web.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.media.domain.Crop;

/** Média tel que le voit le backoffice (contrats/medias-api.yaml). Jamais une adresse d'original privé. */
public record MediaAdmin(
        UUID id,
        String originalName,
        String typeMime,
        String slot,
        String ratio,
        int width,
        int height,
        int weight,
        Crop crop,
        int revision,
        List<AdminVariant> variants,
        String preview,
        String previewComplete,
        String altFr,
        String altAr,
        boolean missingFrDescription,
        boolean missingArDescription,
        String uploadedBy,
        Instant uploadedAt,
        int version) {

    /** Un fichier servi : dimensions, format, adresse publique relative et poids. */
    public record AdminVariant(int width, int height, String format, String url, int weight) {}
}
