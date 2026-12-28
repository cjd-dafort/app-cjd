package mr.cjd.site.team.web.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/** Nouvel ordre des quatre publics (SPEC 033). */
public record AudienceOrderRequest(
        @NotNull(message = "La liste est obligatoire") @Size(max = 4, message = "Liste trop longue")
        List<@NotNull String> keys) {}
