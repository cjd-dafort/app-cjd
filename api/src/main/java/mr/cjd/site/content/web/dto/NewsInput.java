package mr.cjd.site.content.web.dto;

import java.time.LocalDate;
import java.util.UUID;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.content.domain.NewsContent;

/**
 * Saisie d'une actualité (contracts/news-api.yaml). {@code version} est absente à la création. Les règles sont vérifiées
 * par {@code NewsValidation}, pour que toutes les erreurs reviennent en une fois, par champ.
 */
public record NewsInput(
        Integer version,
        UUID coverId,
        LocalDate displayDate,
        BilingualText title,
        BilingualText summary,
        BilingualText body) {

    public NewsContent content() {
        return new NewsContent(coverId, displayDate, title, summary, body);
    }
}
