package mr.cjd.site.content.api;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.media.api.PublicImage;

/**
 * Actions à afficher sur le site, dans une langue (research.md R-08). Les champs vides dans cette langue sont
 * {@code null} (jamais remplacés par l'autre langue) ; les chiffres sans libellé dans cette langue sont retirés. En arabe,
 * une action sans titre ou sans description arabe est absente (SPEC 006.3).
 */
public record ActionsDisplay(List<Year> years, boolean preview) {

    public record Year(int schoolYear, String label, List<Card> actions) {}

    public record Card(
            UUID id,
            LocalDate date,
            String place,
            String title,
            String description,
            String shortNote,
            boolean featured,
            PublicImage photo,
            List<Result> results) {}

    public record Result(String value, String label) {}
}
