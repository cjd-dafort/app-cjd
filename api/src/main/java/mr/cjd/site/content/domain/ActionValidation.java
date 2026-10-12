package mr.cjd.site.content.domain;

import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import mr.cjd.site.common.ApiError.FieldError;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.common.InputNormalizer;

/**
 * Règles de saisie et de publication d'une action (research.md R-11). L'API est l'autorité : ces règles protègent le
 * site même si l'écran est contourné. Les champs d'erreur sont des chemins : {@code title.fr}, {@code results[1].total}…
 */
public final class ActionValidation {

    public static final int TITLE_MAX = 140;
    public static final int PLACE_MAX = 80;
    public static final int DESCRIPTION_MAX = 300;
    public static final int SHORT_NOTE_MAX = 80;
    public static final int RESULT_LABEL_MAX = 120;
    public static final int RESULTS_MAX = 4;
    public static final int TOTAL_MAX = 100_000;

    public static final String TITLE_REQUIRED = "Le titre est obligatoire";
    public static final String DATE_REQUIRED = "La date est obligatoire";
    public static final String UNKNOWN_SCHOOL_YEAR = "Année scolaire inconnue";
    public static final String TO_FILL_IN = "À renseigner pour publier";
    public static final String PHOTO_REQUIRED = "Choisissez une photo pour publier";

    private ActionValidation() {}

    /** Contenu nettoyé (NFC, espaces, vide → {@code null}) et erreurs de saisie par champ. */
    public record Normalization(ActionContent content, List<FieldError> errors) {}

    /** Ce qui vaut à l'enregistrement comme à la publication : titre FR, date, année, longueurs, résultats. */
    public static Normalization normalize(ActionContent raw, Clock clock) {
        var errors = new ArrayList<FieldError>();
        var title = clean("title", raw.title(), TITLE_MAX, errors);
        if (title.fr() == null && errors.stream().noneMatch(e -> e.field().equals("title.fr"))) {
            errors.add(new FieldError("title.fr", TITLE_REQUIRED));
        }
        var place = clean("place", raw.place(), PLACE_MAX, errors);
        var description = clean("description", raw.description(), DESCRIPTION_MAX, errors);
        var shortNote = clean("shortNote", raw.shortNote(), SHORT_NOTE_MAX, errors);
        if (raw.date() == null) {
            errors.add(new FieldError("date", DATE_REQUIRED));
        }
        if (raw.schoolYear() == null || !SchoolYear.isAvailable(raw.schoolYear(), clock)) {
            errors.add(new FieldError("schoolYear", UNKNOWN_SCHOOL_YEAR));
        }

        // Une liste trop longue est refusée d'emblée, sans parcourir ses éléments (coût borné).
        if (raw.results().size() > RESULTS_MAX) {
            errors.add(new FieldError("results", RESULTS_MAX + " maximum"));
            return new Normalization(raw, List.copyOf(errors));
        }
        var results = new ArrayList<ActionResult>();
        for (int i = 0; i < raw.results().size(); i++) {
            var result = raw.results().get(i);
            var path = "results[" + i + "]";
            verifyNumbers(path, result.admitted(), result.total(), errors);
            results.add(new ActionResult(
                    result.admitted(),
                    result.total(),
                    clean(path + ".label", result.label(), RESULT_LABEL_MAX, errors)));
        }

        var content = new ActionContent(
                raw.photoId(),
                raw.date(),
                raw.schoolYear(),
                place,
                title,
                description,
                shortNote,
                raw.featured(),
                results);
        return new Normalization(content, List.copyOf(errors));
    }

    /**
     * Ce qui manque pour publier, hors photo (vérifiée avec le module {@code media}) : le titre arabe (FR-003, SC-002) et
     * le libellé français de chaque résultat présent. Les autres champs arabes vides ne bloquent pas (FR-012).
     */
    public static List<FieldError> forPublication(ActionContent content) {
        var errors = new ArrayList<FieldError>();
        if (content.title().ar() == null) {
            errors.add(new FieldError("title.ar", TO_FILL_IN));
        }
        for (int i = 0; i < content.results().size(); i++) {
            if (content.results().get(i).label().fr() == null) {
                errors.add(new FieldError("results[" + i + "].label.fr", TO_FILL_IN));
            }
        }
        return errors;
    }

    /** {@code 0 ≤ admis ≤ total} et {@code 1 ≤ total ≤ 100 000}, les deux renseignés. */
    private static void verifyNumbers(String path, Integer admitted, Integer total, List<FieldError> errors) {
        boolean totalValid = false;
        if (total == null) {
            errors.add(new FieldError(path + ".total", FindingsValidation.INTEGER_EXPECTED));
        } else if (total < 1 || total > TOTAL_MAX) {
            errors.add(new FieldError(path + ".total", FindingsValidation.TOTAL_RANGE));
        } else {
            totalValid = true;
        }
        if (admitted == null) {
            errors.add(new FieldError(path + ".admitted", FindingsValidation.INTEGER_EXPECTED));
        } else if (admitted < 0) {
            errors.add(new FieldError(path + ".admitted", FindingsValidation.POSITIVE_EXPECTED));
        } else if (totalValid && admitted > total) {
            errors.add(new FieldError(path + ".admitted", FindingsValidation.ADMITTED_ABOVE_TOTAL));
        }
    }

    private static BilingualText clean(String path, BilingualText entered, int limit, List<FieldError> errors) {
        return new BilingualText(
                cleanText(path + ".fr", entered.fr(), limit, errors),
                cleanText(path + ".ar", entered.ar(), limit, errors));
    }

    private static String cleanText(String field, String entered, int limit, List<FieldError> errors) {
        var result = InputNormalizer.normalize(entered);
        if (result.forbidden()) {
            errors.add(new FieldError(field, FindingsValidation.FORBIDDEN_CHARACTERS));
            return null;
        }
        if (InputNormalizer.length(result.value()) > limit) {
            errors.add(new FieldError(field, limit + " caractères au plus"));
        }
        return result.value();
    }
}
