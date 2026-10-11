package mr.cjd.site.content.web.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/** Nouvel ordre des actions d'une année scolaire (R-05). */
public record OrderRequest(
        @NotNull(message = "L'année scolaire est obligatoire")
        Integer schoolYear,

        @NotNull(message = "La liste est obligatoire") @Size(max = 500, message = "Liste trop longue")
        List<UUID> ids) {}
