package mr.cjd.site.content.web.dto;

import jakarta.validation.constraints.NotNull;

/** Corps d'une publication ou d'une dépublication : la version lue au chargement de l'écran. */
public record VersionRequest(
        @NotNull(message = "La version est obligatoire") Integer version) {}
