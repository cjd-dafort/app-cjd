package mr.cjd.site.messages.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.Language;
import org.junit.jupiter.api.Test;

/** Règles de saisie du formulaire (FR-001, R-03) : une erreur par champ, texte brut, contact normalisé. */
class MessageValidationTests {

    private static MessageValidation.Raw raw(
            String name, String contact, String profile, String text, String language) {
        return new MessageValidation.Raw(name, contact, profile, text, language);
    }

    private static MessageValidation.Raw valid(String contact) {
        return raw("Mariem S.", contact, "DONOR", "Un message de plus de dix caractères", "FR");
    }

    private static List<String> fieldsInError(MessageValidation.Raw raw) {
        var error = (ApiError) catchThrowable(raw);
        return error.errors().stream().map(ApiError.FieldError::field).toList();
    }

    private static Throwable catchThrowable(MessageValidation.Raw raw) {
        try {
            MessageValidation.clean(raw);
        } catch (ApiError e) {
            return e;
        }
        throw new AssertionError("Une erreur de saisie était attendue");
    }

    @Test
    void validSubmissionIsCleaned() {
        var clean = MessageValidation.clean(
                raw("  Mariem   S. ", "Mariem@Exemple.TEST", "donor", "Un message de dix caractères", "ar"));

        assertThat(clean.name()).isEqualTo("Mariem S.");
        assertThat(clean.contact()).isEqualTo("mariem@exemple.test");
        assertThat(clean.contactType()).isEqualTo(ContactType.EMAIL);
        assertThat(clean.profile()).isEqualTo(Profile.DONOR);
        assertThat(clean.language()).isEqualTo(Language.AR);
    }

    @Test
    void localMauritanianPhoneGetsInternationalPrefix() {
        var clean = MessageValidation.clean(valid("22 33 44 55"));

        assertThat(clean.contactType()).isEqualTo(ContactType.PHONE);
        assertThat(clean.contact()).isEqualTo("+22222334455");
    }

    @Test
    void internationalPhoneFormsAreNormalized() {
        assertThat(MessageValidation.clean(valid("+222 22-33-44-55")).contact()).isEqualTo("+22222334455");
        assertThat(MessageValidation.clean(valid("00222 22334455")).contact()).isEqualTo("+22222334455");
        assertThat(MessageValidation.clean(valid("+33 6 12 34 56 78")).contact())
                .isEqualTo("+33612345678");
    }

    @Test
    void arabicIndicDigitsAreAccepted() {
        assertThat(MessageValidation.clean(valid("٢٢٣٣٤٤٥٥")).contact()).isEqualTo("+22222334455");
    }

    @Test
    void contactThatIsNeitherEmailNorPhoneIsRefused() {
        assertThat(fieldsInError(valid("pas un contact"))).containsExactly("contact");
        assertThat(fieldsInError(valid("123"))).containsExactly("contact");
        assertThat(fieldsInError(valid("a@b"))).containsExactly("contact");
        assertThat(fieldsInError(valid("a@@b.test"))).containsExactly("contact");
        assertThat(fieldsInError(valid("x,boss@cjd.mr"))).containsExactly("contact");
        assertThat(fieldsInError(valid("a?cc=x@b.mr"))).containsExactly("contact");
        assertThat(fieldsInError(valid("\"a\"@b.mr"))).containsExactly("contact");
        assertThat(fieldsInError(valid("+1234567890123456"))).containsExactly("contact");
    }

    @Test
    void everyFieldIsRequiredAndErrorsAreReportedTogether() {
        assertThat(fieldsInError(raw(" ", "", null, "  ", null)))
                .containsExactlyInAnyOrder("name", "contact", "profile", "text", "language");
    }

    @Test
    void lengthLimitsAreEnforced() {
        assertThat(fieldsInError(raw("M", "a@b.test", "DONOR", "Un message de dix caractères", "FR")))
                .containsExactly("name");
        assertThat(fieldsInError(raw("x".repeat(81), "a@b.test", "DONOR", "Un message de dix caractères", "FR")))
                .containsExactly("name");
        assertThat(fieldsInError(raw("Mariem", "a@b.test", "DONOR", "court", "FR")))
                .containsExactly("text");
        assertThat(fieldsInError(raw("Mariem", "a@b.test", "DONOR", "x".repeat(2001), "FR")))
                .containsExactly("text");
        assertThat(MessageValidation.clean(raw("Mariem", "a@b.test", "DONOR", "x".repeat(2000), "FR"))
                        .text())
                .hasSize(2000);
    }

    @Test
    void unknownProfileAndLanguageAreRefused() {
        assertThat(fieldsInError(raw("Mariem", "a@b.test", "ROBOT", "Un message de dix caractères", "FR")))
                .containsExactly("profile");
        assertThat(fieldsInError(raw("Mariem", "a@b.test", "DONOR", "Un message de dix caractères", "EN")))
                .containsExactly("language");
    }

    @Test
    void controlAndBidirectionalCharactersAreRefused() {
        assertThat(fieldsInError(raw("Mar‮iem", "a@b.test", "DONOR", "Un message de dix caractères", "FR")))
                .containsExactly("name");
        assertThat(fieldsInError(raw("Mariem", "a@b.test", "DONOR", "Un message\u0000 de dix caractères", "FR")))
                .containsExactly("text");
    }

    @Test
    void messageKeepsItsLineBreaks() {
        var clean = MessageValidation.clean(
                raw("Mariem", "a@b.test", "DONOR", "Bonjour,\r\n\r\n\r\nUne question  ici.\n", "FR"));

        assertThat(clean.text()).isEqualTo("Bonjour,\n\nUne question ici.");
    }

    @Test
    void noteIsOptionalAndLimited() {
        assertThat(MessageValidation.note("   ")).isNull();
        assertThat(MessageValidation.note("Rappelée le 30/09.")).isEqualTo("Rappelée le 30/09.");
        assertThatThrownBy(() -> MessageValidation.note("x".repeat(2001))).isInstanceOf(ApiError.class);
    }

    @Test
    void searchTextIgnoresCaseAndAccents() {
        assertThat(MessageValidation.searchText("Aïcha K.", "Je suis étudiant")).isEqualTo("aicha k. je suis etudiant");
        assertThat(MessageValidation.searchTerm("ÉTUDIANT_%")).isEqualTo("etudiant\\_\\%");
    }
}
