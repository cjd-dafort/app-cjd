package mr.cjd.site.team.web.dto;

import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/** Lignes et ordre affichés à l'écran ; {@code ids} absent : toute la liste. */
public record ExportInput(
        @Size(max = 10_000, message = "Liste trop longue") List<UUID> ids) {}
