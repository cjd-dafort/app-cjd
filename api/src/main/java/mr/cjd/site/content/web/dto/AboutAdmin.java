package mr.cjd.site.content.web.dto;

import java.time.Instant;
import java.util.List;

/** « Qui sommes-nous » complet (FR et AR) pour l'écran d'administration. */
public record AboutAdmin(
        int version,
        AboutInput.Text title,
        AboutInput.Text presentation,
        AboutInput.Text vision,
        AboutInput.Text actionArea,
        List<AboutInput.Mission> missions,
        int missingArabicFields,
        String updatedBy,
        Instant updatedAt) {}
