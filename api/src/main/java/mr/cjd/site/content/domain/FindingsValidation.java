package mr.cjd.site.content.domain;

import java.util.ArrayList;
import java.util.List;
import mr.cjd.site.common.ApiError.FieldError;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.common.InputNormalizer;

/**
 * Règles de saisie et de publication du constat (data-model.md « Règles de validation », R-05). L'API est l'autorité :
 * ces règles protègent le site même si l'écran est contourné. Les champs d'erreur sont des chemins : {@code title.fr},
 * {@code keyFigures[1].value}, {@code examResults[0].admitted}…
 */
public final class FindingsValidation {

    public static final int TITLE_MAX = 140;
    public static final int EXPLANATION_MAX = 600;
    public static final int VALUE_MAX = 12;
    public static final int KEY_FIGURE_LABEL_MAX = 80;
    public static final int EXAM_RESULT_LABEL_MAX = 160;
    public static final int KEY_FIGURES_MAX = 2;
    public static final int EXAM_RESULTS_MAX = 4;
    public static final int TOTAL_MAX = 100_000;

    public static final String FORBIDDEN_CHARACTERS = "Caractères non autorisés";
    public static final String TO_FILL_IN = "À renseigner pour publier";
    public static final String ADMITTED_ABOVE_TOTAL = "Le nombre d'admis ne peut pas dépasser le total";
    public static final String TO_CONFIRM_BLOCKS = "Un chiffre reste à confirmer";
    public static final String VALUE_REQUIRED = "Valeur obligatoire";
    public static final String INTEGER_EXPECTED = "Nombre entier attendu";
    public static final String POSITIVE_EXPECTED = "Nombre positif attendu";
    public static final String TOTAL_RANGE = "Entre 1 et 100 000";

    private FindingsValidation() {}

    /** Contenu nettoyé (NFC, espaces, vide → {@code null}) et erreurs de saisie par champ. */
    public record Normalization(FindingsContent content, List<FieldError> errors) {}

    /**
     * Nettoie la saisie et vérifie ce qui vaut à l'enregistrement comme à la publication : longueurs, caractères,
     * bornes des listes, valeur de chaque chiffre, admis et total de chaque résultat.
     */
    public static Normalization normalize(FindingsContent raw) {
        var errors = new ArrayList<FieldError>();
        var title = clean("title", raw.title(), TITLE_MAX, errors);
        var explanation = clean("explanation", raw.explanation(), EXPLANATION_MAX, errors);

        // Une liste trop longue est refusée d'emblée, sans parcourir ses éléments (coût borné, réponse courte).
        if (raw.keyFigures().size() > KEY_FIGURES_MAX || raw.examResults().size() > EXAM_RESULTS_MAX) {
            if (raw.keyFigures().size() > KEY_FIGURES_MAX) {
                errors.add(new FieldError("keyFigures", KEY_FIGURES_MAX + " maximum"));
            }
            if (raw.examResults().size() > EXAM_RESULTS_MAX) {
                errors.add(new FieldError("examResults", EXAM_RESULTS_MAX + " maximum"));
            }
            return new Normalization(raw, List.copyOf(errors));
        }
        var keyFigures = new ArrayList<KeyFigure>();
        for (int i = 0; i < raw.keyFigures().size(); i++) {
            var figure = raw.keyFigures().get(i);
            var path = "keyFigures[" + i + "]";
            var before = errors.size();
            var value = cleanText(path + ".value", figure.value(), VALUE_MAX, errors);
            if (value == null && errors.size() == before) {
                errors.add(new FieldError(path + ".value", VALUE_REQUIRED));
            }
            keyFigures.add(new KeyFigure(value, clean(path + ".label", figure.label(), KEY_FIGURE_LABEL_MAX, errors)));
        }

        var examResults = new ArrayList<ExamResult>();
        for (int i = 0; i < raw.examResults().size(); i++) {
            var result = raw.examResults().get(i);
            var path = "examResults[" + i + "]";
            verifyNumbers(path, result, errors);
            examResults.add(new ExamResult(
                    result.admitted(),
                    result.total(),
                    clean(path + ".label", result.label(), EXAM_RESULT_LABEL_MAX, errors),
                    result.toConfirm()));
        }

        var content = new FindingsContent(title, explanation, keyFigures, examResults);
        return new Normalization(content, List.copyOf(errors));
    }

    /**
     * Ce qui manque pour publier : le titre et le texte d'explication <b>français</b>, et le libellé français de chaque
     * chiffre et de chaque résultat présent, et aucun nombre d'admis à confirmer (SPEC 032, FR-005). Les champs arabes
     * vides ne bloquent pas (avertissement, FR-012).
     */
    public static List<FieldError> forPublication(FindingsContent content) {
        var errors = new ArrayList<FieldError>();
        if (content.title().fr() == null) {
            errors.add(new FieldError("title.fr", TO_FILL_IN));
        }
        if (content.explanation().fr() == null) {
            errors.add(new FieldError("explanation.fr", TO_FILL_IN));
        }
        for (int i = 0; i < content.keyFigures().size(); i++) {
            if (content.keyFigures().get(i).label().fr() == null) {
                errors.add(new FieldError("keyFigures[" + i + "].label.fr", TO_FILL_IN));
            }
        }
        for (int i = 0; i < content.examResults().size(); i++) {
            if (content.examResults().get(i).label().fr() == null) {
                errors.add(new FieldError("examResults[" + i + "].label.fr", TO_FILL_IN));
            }
            if (content.examResults().get(i).toConfirm()) {
                errors.add(new FieldError("examResults[" + i + "].admitted", TO_CONFIRM_BLOCKS));
            }
        }
        return errors;
    }

    /**
     * {@code 0 ≤ admis ≤ total} et {@code 1 ≤ total ≤ 100 000} (FR-004). Le nombre d'admis peut manquer tant qu'il est
     * « à confirmer » (SPEC 032) : la version s'enregistre mais ne se publie pas.
     */
    private static void verifyNumbers(String path, ExamResult result, List<FieldError> errors) {
        var admitted = result.admitted();
        var total = result.total();
        boolean totalValid = false;
        if (total == null) {
            errors.add(new FieldError(path + ".total", INTEGER_EXPECTED));
        } else if (total < 1 || total > TOTAL_MAX) {
            errors.add(new FieldError(path + ".total", TOTAL_RANGE));
        } else {
            totalValid = true;
        }
        if (admitted == null) {
            if (result.toConfirm()) {
                return;
            }
            errors.add(new FieldError(path + ".admitted", INTEGER_EXPECTED));
        } else if (admitted < 0) {
            errors.add(new FieldError(path + ".admitted", POSITIVE_EXPECTED));
        } else if (totalValid && admitted > total) {
            errors.add(new FieldError(path + ".admitted", ADMITTED_ABOVE_TOTAL));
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
            errors.add(new FieldError(field, FORBIDDEN_CHARACTERS));
            return null;
        }
        if (InputNormalizer.length(result.value()) > limit) {
            errors.add(new FieldError(field, limit + " caractères au plus"));
        }
        return result.value();
    }
}
