package mr.cjd.site.settings.web.dto;

import jakarta.validation.constraints.NotEmpty;
import java.util.Map;

/** Valeurs à enregistrer, par clé ; {@code null} ou chaîne vide vide le paramètre. */
public record ValueBatch(
        @NotEmpty(message = "Indiquez au moins une valeur.") Map<String, String> values) {}
