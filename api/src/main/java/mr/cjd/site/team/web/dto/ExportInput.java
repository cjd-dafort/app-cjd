package mr.cjd.site.team.web.dto;

import java.util.List;
import java.util.UUID;

/** Lignes et ordre affichés à l'écran ; {@code ids} absent : toute la liste. */
public record ExportInput(List<UUID> ids) {}
