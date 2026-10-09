package mr.cjd.site.content.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import mr.cjd.site.common.ApiError.FieldError;
import mr.cjd.site.common.BilingualText;
import org.junit.jupiter.api.Test;

class HeroValidationTests {

    private static HeroContent content(
            BilingualText title, BilingualText intro, BilingualText button1, BilingualText button2) {
        return new HeroContent(title, null, intro, button1, button2, null);
    }

    private static BilingualText t(String fr, String ar) {
        return new BilingualText(fr, ar);
    }

    @Test
    void limitsAreThoseOfTheSpec() {
        assertThat(HeroFields.TITLE.limit()).isEqualTo(90);
        assertThat(HeroFields.HIGHLIGHTED_WORD.limit()).isEqualTo(90);
        assertThat(HeroFields.INTRO.limit()).isEqualTo(220);
        assertThat(HeroFields.BUTTON1.limit()).isEqualTo(24);
        assertThat(HeroFields.BUTTON2.limit()).isEqualTo(24);
    }

    @Test
    void inputWithinLimitsGivesNoError() {
        var result = HeroValidation.normalize(content(
                t("t".repeat(90), "ت".repeat(90)),
                t("i".repeat(220), "ا".repeat(220)),
                t("b".repeat(24), null),
                t(null, "ب".repeat(24))));

        assertThat(result.errors()).isEmpty();
    }

    @Test
    void eachOverrunGivesErrorOnItsField() {
        var result = HeroValidation.normalize(content(
                t("t".repeat(91), "ت"), t("i", "ا".repeat(221)), t("b".repeat(25), null), t(null, "ب".repeat(25))));

        assertThat(result.errors())
                .containsExactly(
                        new FieldError("title.fr", "90 caractères au plus"),
                        new FieldError("intro.ar", "220 caractères au plus"),
                        new FieldError("button1.fr", "24 caractères au plus"),
                        new FieldError("button2.ar", "24 caractères au plus"));
    }

    @Test
    void lengthIsCountedAfterCleaning() {
        // 90 caractères utiles entourés d'espaces et de retours à la ligne : accepté
        var result = HeroValidation.normalize(content(t("  " + "t".repeat(90) + " \n", null), null, null, null));

        assertThat(result.errors()).isEmpty();
        assertThat(result.content().title().fr()).hasSize(90);
    }

    @Test
    void forbiddenCharactersGiveErrorAndFieldIsEmpty() {
        var result = HeroValidation.normalize(content(t("Titre‮", "Texte\u0000"), null, null, null));

        assertThat(result.errors())
                .containsExactly(
                        new FieldError("title.fr", "Caractères non autorisés"),
                        new FieldError("title.ar", "Caractères non autorisés"));
        assertThat(result.content().title()).isEqualTo(BilingualText.EMPTY);
    }

    @Test
    void wordMustAppearAsIsInTitleOfItsLanguage() {
        var missing = HeroValidation.normalize(new HeroContent(
                t("Aidons à réussir", "لنساعد على النجاح"), t("unknown", "كلمة"), null, null, null, null));
        var present = HeroValidation.normalize(new HeroContent(
                t("Aidons à réussir", "لنساعد على النجاح"), t("réussir", "النجاح"), null, null, null, null));
        var withoutWord = HeroValidation.normalize(new HeroContent(t("Titre", null), null, null, null, null, null));

        assertThat(missing.errors())
                .containsExactly(
                        new FieldError("highlightedWord.fr", "Doit apparaître tel quel dans le titre"),
                        new FieldError("highlightedWord.ar", "Doit apparaître tel quel dans le titre"));
        assertThat(present.errors()).isEmpty();
        assertThat(withoutWord.errors()).isEmpty();
    }

    @Test
    void firstOccurrenceIsEnoughAndCaseMatters() {
        var several = HeroValidation.normalize(
                new HeroContent(t("réussir et réussir encore", null), t("réussir", null), null, null, null, null));
        var caseValue = HeroValidation.normalize(
                new HeroContent(t("Aidons à réussir", null), t("RÉUSSIR", null), null, null, null, null));

        assertThat(several.errors()).isEmpty();
        assertThat(caseValue.errors())
                .containsExactly(new FieldError("highlightedWord.fr", "Doit apparaître tel quel dans le titre"));
    }

    @Test
    void photoIsKeptAsIs() {
        var photo = UUID.randomUUID();
        var result = HeroValidation.normalize(new HeroContent(t("Titre", null), null, null, null, null, photo));

        assertThat(result.content().photoId()).isEqualTo(photo);
    }

    @Test
    void publicationRequiresTheFourFrenchFields() {
        var empty = HeroValidation.forPublication(HeroContent.EMPTY);
        var complete = HeroValidation.forPublication(content(t("T", null), t("I", null), t("B1", null), t("B2", null)));

        assertThat(empty)
                .containsExactly(
                        new FieldError("title.fr", "À renseigner pour publier"),
                        new FieldError("intro.fr", "À renseigner pour publier"),
                        new FieldError("button1.fr", "À renseigner pour publier"),
                        new FieldError("button2.fr", "À renseigner pour publier"));
        assertThat(complete).isEmpty();
    }

    @Test
    void emptyArabicDoesNotPreventPublication() {
        var errors = HeroValidation.forPublication(content(t("T", null), t("I", null), t("B1", null), t("B2", null)));

        assertThat(errors).isEmpty();
    }

    @Test
    void emptyArabicFieldsAndCompletenessFollowFrench() {
        var content = new HeroContent(
                t("Titre", "عنوان"), t("réussir", null), t("Intro", null), t("Don", "تبرع"), t(null, "زر"), null);

        assertThat(content.emptyArFields()).containsExactly(HeroFields.HIGHLIGHTED_WORD, HeroFields.INTRO);
        // 4 champs français renseignés (titre, mot, intro, bouton 1) ; 2 d'entre eux ont leur version arabe
        assertThat(content.arCompleteness()).isEqualTo(new HeroContent.Completeness(2, 4));
    }
}
