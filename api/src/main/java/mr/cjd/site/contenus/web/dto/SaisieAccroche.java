package mr.cjd.site.contenus.web.dto;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;
import mr.cjd.site.commun.TexteBilingue;

/**
 * Corps de l'enregistrement : la version lue au chargement de l'écran et le contenu de l'accroche. Un champ absent ou
 * {@code null} est un champ vide (contracts/accroche-api.yaml).
 */
public record SaisieAccroche(
        @NotNull(message = "La version est obligatoire") Integer version,
        TexteBilingue titre,
        TexteBilingue motValeur,
        TexteBilingue intro,
        TexteBilingue bouton1,
        TexteBilingue bouton2,
        UUID photoId) {}
