package mr.cjd.site.content.web.dto;

import jakarta.validation.constraints.NotNull;

/** Corps de la publication : la version lue au chargement de l'écran. */
public record PublicationRequest(
        @NotNull(message = "La version est obligatoire") Integer version) {}
