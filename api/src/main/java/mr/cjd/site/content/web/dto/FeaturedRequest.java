package mr.cjd.site.content.web.dto;

import jakarta.validation.constraints.NotNull;

/** Mise à la une d'une action (SPEC 006.3) : la version lue par l'écran et le réglage voulu. */
public record FeaturedRequest(
        @NotNull(message = "La version est obligatoire") Integer version,
        @NotNull(message = "Le réglage est obligatoire") Boolean featured) {}
