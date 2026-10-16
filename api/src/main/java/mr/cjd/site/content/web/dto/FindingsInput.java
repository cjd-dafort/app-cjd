package mr.cjd.site.content.web.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.content.domain.ExamResult;
import mr.cjd.site.content.domain.KeyFigure;

/**
 * Corps de l'enregistrement du constat : la version lue au chargement de l'écran et la saisie complète, listes dans
 * l'ordre voulu. Un champ absent ou {@code null} est vide (contracts/findings-api.yaml).
 */
public record FindingsInput(
        @NotNull(message = "La version est obligatoire") Integer version,
        BilingualText title,
        BilingualText explanation,
        @Size(max = 2, message = "2 maximum") List<KeyFigure> keyFigures,
        @Size(max = 8, message = "8 maximum") List<ExamResult> examResults) {}
