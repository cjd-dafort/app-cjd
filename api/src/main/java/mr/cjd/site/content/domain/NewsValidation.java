package mr.cjd.site.content.domain;

import java.util.ArrayList;
import java.util.List;
import mr.cjd.site.common.ApiError.FieldError;
import mr.cjd.site.common.BilingualText;

/** Règles de saisie d'une actualité (FR-001). Toutes les erreurs sont rendues en une fois, par champ. */
public final class NewsValidation {

    public static final int TITLE_MAX = 100;
    public static final int SUMMARY_MAX = 200;
    public static final int BODY_MAX = 20_000;

    /** Saisie nettoyée (espaces superflus retirés, texte vide → {@code null}) et erreurs trouvées. */
    public record Normalization(NewsContent content, List<FieldError> errors) {}

    private NewsValidation() {}

    /** Pour enregistrer : le titre français est obligatoire (il donne le slug), les longueurs sont bornées. */
    public static Normalization normalize(NewsContent raw) {
        var content = new NewsContent(
                raw.coverId(),
                raw.displayDate(),
                clean(raw.title(), false),
                clean(raw.summary(), false),
                clean(raw.body(), true));
        var errors = new ArrayList<FieldError>();
        if (content.title().fr() == null) {
            errors.add(new FieldError("title.fr", "Le titre en français est obligatoire"));
        }
        length(errors, "title", content.title(), TITLE_MAX);
        length(errors, "summary", content.summary(), SUMMARY_MAX);
        length(errors, "body", content.body(), BODY_MAX);
        return new Normalization(content, errors);
    }

    /**
     * Pour publier ou programmer : date affichée, résumé, texte français et photo en plus (SPEC 010.2, FR-001). L'arabe
     * peut manquer (SPEC 010, FR-006).
     */
    public static List<FieldError> forPublication(NewsContent content) {
        var errors = new ArrayList<FieldError>();
        if (content.coverId() == null) {
            errors.add(new FieldError("coverId", "La photo est obligatoire pour publier"));
        }
        if (content.displayDate() == null) {
            errors.add(new FieldError("displayDate", "La date affichée est obligatoire pour publier"));
        }
        if (content.summary().fr() == null) {
            errors.add(new FieldError("summary.fr", "Le résumé en français est obligatoire pour publier"));
        }
        if (content.body().fr() == null) {
            errors.add(new FieldError("body.fr", "Le texte en français est obligatoire pour publier"));
        }
        return errors;
    }

    private static void length(List<FieldError> errors, String field, BilingualText text, int max) {
        if (text.fr() != null && text.fr().length() > max) {
            errors.add(new FieldError(field + ".fr", max + " caractères au plus"));
        }
        if (text.ar() != null && text.ar().length() > max) {
            errors.add(new FieldError(field + ".ar", max + " caractères au plus"));
        }
    }

    private static BilingualText clean(BilingualText text, boolean multiline) {
        return new BilingualText(clean(text.fr(), multiline), clean(text.ar(), multiline));
    }

    private static String clean(String value, boolean multiline) {
        if (value == null) {
            return null;
        }
        var trimmed = multiline ? value.strip() : value.strip().replaceAll("\\s+", " ");
        return trimmed.isEmpty() ? null : trimmed;
    }
}
