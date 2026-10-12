package mr.cjd.site.content.domain;

import java.util.ArrayList;
import java.util.List;
import mr.cjd.site.common.ApiError.FieldError;
import mr.cjd.site.common.BilingualText;
import mr.cjd.site.common.InputNormalizer;

/**
 * Règles de saisie et de publication de l'accroche (data-model.md « Règles de validation »). Ces règles protègent le
 * site même si l'écran est contourné : l'API est l'autorité.
 */
public final class HeroValidation {

    public static final String FORBIDDEN_CHARACTERS = "Caractères non autorisés";
    public static final String TO_FILL_IN = "À renseigner pour publier";
    public static final String WORD_MISSING = "Doit apparaître tel quel dans le titre";

    private HeroValidation() {}

    /** Contenu nettoyé (NFC, espaces, vide → {@code null}) et erreurs de saisie par champ. */
    public record Normalization(HeroContent content, List<FieldError> errors) {}

    /**
     * Nettoie la saisie et en vérifie les limites : titre 90, mot 90, introduction 220, boutons 24 caractères (points de
     * code), pas de caractère de contrôle ni de formatage bidirectionnel invisible. Utilisable à l'enregistrement
     * comme à la publication.
     */
    public static Normalization normalize(HeroContent raw) {
        var errors = new ArrayList<FieldError>();
        var texts = new java.util.EnumMap<HeroFields, BilingualText>(HeroFields.class);
        for (var field : HeroFields.values()) {
            var entered = raw.text(field);
            texts.put(
                    field,
                    new BilingualText(
                            clean(field, "fr", entered.fr(), errors), clean(field, "ar", entered.ar(), errors)));
        }
        var content = new HeroContent(
                texts.get(HeroFields.TITLE),
                texts.get(HeroFields.HIGHLIGHTED_WORD),
                texts.get(HeroFields.INTRO),
                texts.get(HeroFields.BUTTON1),
                texts.get(HeroFields.BUTTON2),
                raw.photoId());
        verifyHighlightedWord(
                "fr", content.title().fr(), content.highlightedWord().fr(), errors);
        verifyHighlightedWord(
                "ar", content.title().ar(), content.highlightedWord().ar(), errors);
        return new Normalization(content, List.copyOf(errors));
    }

    /**
     * Ce qui manque pour publier, côté textes : le titre, l'introduction et les deux libellés de boutons <b>français</b>.
     * Les champs arabes vides n'empêchent pas la publication (ils donnent un avertissement, FR-009).
     */
    public static List<FieldError> forPublication(HeroContent content) {
        var errors = new ArrayList<FieldError>();
        for (var field : List.of(HeroFields.TITLE, HeroFields.INTRO, HeroFields.BUTTON1, HeroFields.BUTTON2)) {
            if (content.text(field).fr() == null) {
                errors.add(new FieldError(field.field("fr"), TO_FILL_IN));
            }
        }
        return errors;
    }

    /**
     * Le mot mis en valeur doit apparaître tel quel dans le titre de sa langue (FR-006, R-06) : après NFC (déjà fait par
     * la normalisation), casse et diacritiques respectés, comme sous-chaîne. Un mot vide n'est pas une erreur ; un mot
     * déjà en erreur (trop long, caractère interdit) n'en reçoit pas une seconde.
     */
    private static void verifyHighlightedWord(String language, String title, String word, List<FieldError> errors) {
        var field = HeroFields.HIGHLIGHTED_WORD.field(language);
        if (word == null || errors.stream().anyMatch(e -> e.field().equals(field))) {
            return;
        }
        if (title == null || !title.contains(word)) {
            errors.add(new FieldError(field, WORD_MISSING));
        }
    }

    private static String clean(HeroFields field, String language, String entered, List<FieldError> errors) {
        var result = InputNormalizer.normalize(entered);
        if (result.forbidden()) {
            errors.add(new FieldError(field.field(language), FORBIDDEN_CHARACTERS));
            return null;
        }
        if (InputNormalizer.length(result.value()) > field.limit()) {
            errors.add(new FieldError(field.field(language), field.limit() + " caractères au plus"));
        }
        return result.value();
    }
}
