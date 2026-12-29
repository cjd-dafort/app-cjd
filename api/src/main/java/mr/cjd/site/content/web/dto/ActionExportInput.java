package mr.cjd.site.content.web.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/** Lignes affichées, dans leur ordre. */
public record ActionExportInput(@NotNull @Size(max = 1000) List<@NotNull UUID> ids) {}
