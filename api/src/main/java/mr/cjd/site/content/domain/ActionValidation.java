package mr.cjd.site.content.domain;

import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import mr.cjd.site.common.ApiError.FieldError;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.common.InputNormalizer;

/**
 * Règles de saisie et de publication d'une action (research.md R-11). L'API est l'autorité : ces règles protègent le
 * site même si l'écran est contourné. Les champs d'erreur sont des chemins : {@code title.fr}, {@code results[1].value}…
 */
public final class ActionValidation {

    public static final int TITLE_MAX = 140;
    public static final int PLACE_MAX = 80;
    public static final int DESCRIPTION_MAX = 300;
    public static final int SHORT_NOTE_MAX = 80;
    public static final int RESULT_LABEL_MAX = 120;
    public static final int RESULTS_MAX = 3;
    public static final int VALUE_MAX = 15;

    public static final String TITLE_REQUIRED = "Le titre est obligatoire";
    public static final String DATE_REQUIRED = "La date est obligatoire";
    public static final String UNKNOWN_SCHOOL_YEAR = "Année scolaire inconnue";
    public static final String TO_FILL_IN = "À renseigner pour publier";
    public static final String FIGURE_EXPECTED = "Indiquez un chiffre";
    public static final String PHOTO_REQUIRED = "Choisissez une photo pour publier";

    private ActionValidation() {}

    /** Contenu nettoyé (NFC, espaces, vide → {@code null}) et erreurs de saisie par champ. */
    public record Normalization(ActionContent content, List<FieldError> errors) {}

    /** Ce qui vaut à l'enregistrement comme à la publication : titre FR, date, année, longueurs, chiffres. */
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
            results.add(new ActionResult(
                    figure(path + ".value", result.value(), errors),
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
     * Ce qui manque pour publier, hors photo (vérifiée avec le module {@code media}) : la description
     * française et le libellé français de chaque chiffre. L'arabe ne bloque pas : une version arabe incomplète est
     * masquée sur le site arabe (SPEC 006.3, FR-005 et FR-006).
     */
    public static List<FieldError> forPublication(ActionContent content) {
        var errors = new ArrayList<FieldError>();
        if (content.description().fr() == null) {
            errors.add(new FieldError("description.fr", TO_FILL_IN));
        }
        for (int i = 0; i < content.results().size(); i++) {
            if (content.results().get(i).label().fr() == null) {
                errors.add(new FieldError("results[" + i + "].label.fr", TO_FILL_IN));
            }
        }
        return errors;
    }

    /** Valeur d'un chiffre : obligatoire, courte, avec au moins un chiffre ou un repère « [À CONFIRMER] ». */
    private static String figure(String field, String entered, List<FieldError> errors) {
        int before = errors.size();
        var value = cleanText(field, entered, VALUE_MAX, errors);
        if (errors.size() == before
                && (value == null || (!value.startsWith("[") && value.chars().noneMatch(Character::isDigit)))) {
            errors.add(new FieldError(field, FIGURE_EXPECTED));
        }
        return value;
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
