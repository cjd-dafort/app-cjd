package mr.cjd.site.team.web.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/** Nouvel ordre : tous les éléments de la liste (R-06). */
public record OrderRequest(
        @NotNull(message = "La liste est obligatoire") @Size(max = 500, message = "Liste trop longue")
        List<UUID> ids) {}
