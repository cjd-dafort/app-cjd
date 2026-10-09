package mr.cjd.site.content.web.dto;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;
import mr.cjd.site.common.BilingualText;

/**
 * Corps de l'enregistrement : la version lue au chargement de l'écran et le contenu de l'accroche. Un champ absent ou
 * {@code null} est un champ vide (contracts/accroche-api.yaml).
 */
public record HeroInput(
        @NotNull(message = "La version est obligatoire") Integer version,
        BilingualText title,
        BilingualText highlightedWord,
        BilingualText intro,
        BilingualText button1,
        BilingualText button2,
        UUID photoId) {}
