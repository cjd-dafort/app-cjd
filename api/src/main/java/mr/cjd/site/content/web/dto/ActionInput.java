package mr.cjd.site.content.web.dto;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.content.domain.ActionContent;
import mr.cjd.site.content.domain.ActionResult;

/**
 * Saisie d'une action (contracts/actions-api.yaml). {@code version} est absente à la création. Les règles de contenu
 * sont vérifiées par {@code ActionValidation}, pour que toutes les erreurs reviennent en une fois, par champ.
 */
public record ActionInput(
        Integer version,
        UUID photoId,
        LocalDate date,
        Integer schoolYear,
        BilingualText place,
        BilingualText title,
        BilingualText description,
        BilingualText shortNote,
        boolean featured,
        List<ActionResult> results) {

    public ActionContent content() {
        return new ActionContent(photoId, date, schoolYear, place, title, description, shortNote, featured, results);
    }
}
