package mr.cjd.site.content.web.dto;

import jakarta.validation.constraints.NotNull;
import java.time.Instant;

/** Corps d'une programmation : la version lue à l'écran et l'heure de publication (ramenée à la minute). */
public record ScheduleRequest(
        @NotNull(message = "La version est obligatoire") Integer version, Instant scheduledFor) {}
