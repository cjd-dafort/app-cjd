package mr.cjd.site.messages;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpStatus;

/** US1 : envoi depuis le site, protections anti-spam, absence de cookie, repli sans JavaScript, journaux sans contenu. */
@ExtendWith(OutputCaptureExtension.class)
class PublicMessageTests extends MessageIntegrationTest {

    @Test
    void validSubmissionIsStoredAsNewWithLanguageAndDate() {
        var response = browser().post("/api/public/messages", validSubmission());

        expected(response, HttpStatus.CREATED);
        assertThat(json(response).get("received").asBoolean()).isTrue();
        assertThat(count()).isEqualTo(1);
        var row = jdbc.queryForMap("select * from message");
        assertThat(row)
                .containsEntry("name", "Mariem S.")
                .containsEntry("status", "NEW")
                .containsEntry("language", "AR");
        assertThat(row).containsEntry("contact", "mariem@exemple.test").containsEntry("contact_type", "EMAIL");
        assertThat(row.get("received_at")).isNotNull();
    }

    @Test
    void invalidFieldsAreReportedTogetherAndNothingIsStored() {
        var response = browser().post("/api/public/messages", submission("", "pas un contact", "DONOR", "court", "FR"));

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        var fields = json(response).get("errors");
        assertThat(fields).hasSize(3);
        assertThat(count()).isZero();
    }

    @Test
    void submissionNeedsNeitherSessionNorCsrfTokenAndSetsNoCookie() {
        var browser = browser();

        var response = browser.postWithoutCsrf("/api/public/messages", validSubmission());

        expected(response, HttpStatus.CREATED);
        assertThat(response.headers().allValues("Set-Cookie")).isEmpty();
        assertThat(browser.cookie("SESSION")).isNull();
        assertThat(browser.cookie("XSRF-TOKEN")).isNull();
    }

    @Test
    void trapFieldFilledIsRefusedSilently(CapturedOutput output) {
        var body = validSubmission().replace("{", "{\"website\":\"http://spam.test\",");

        var response = browser().post("/api/public/messages", body);

        expected(response, HttpStatus.CREATED);
        assertThat(json(response).get("received").asBoolean()).isTrue();
        assertThat(count()).isZero();
        assertThat(output).contains("champ piège");
    }

    @Test
    void fourthSubmissionOfTheHourIsRefusedSilentlyAndLoggedWithoutContent(CapturedOutput output) {
        for (int i = 0; i < 3; i++) {
            var body = submission("Mariem " + i, "mariem" + i + "@exemple.test", "DONOR", LONG_TEXT + " " + i, "FR");
            expected(browser().fromIp("203.0.113.9").post("/api/public/messages", body), HttpStatus.CREATED);
        }
        var fourth =
                submission("Visiteur Secret", "secret@exemple.test", "DONOR", "Texte confidentiel du visiteur", "FR");

        var response = browser().fromIp("203.0.113.9").post("/api/public/messages", fourth);

        expected(response, HttpStatus.CREATED);
        assertThat(count()).isEqualTo(3);
        assertThat(output).contains("limite d'envois").contains("203.0.113.0/24");
        assertThat(output)
                .doesNotContain("Visiteur Secret")
                .doesNotContain("secret@exemple.test")
                .doesNotContain("confidentiel");
        // une autre adresse n'est pas touchée
        expected(browser().fromIp("203.0.113.77").post("/api/public/messages", validSubmission()), HttpStatus.CREATED);
        assertThat(count()).isEqualTo(4);
    }

    @Test
    void invalidSubmissionsAlsoCountAgainstTheLimit() {
        for (int i = 0; i < 3; i++) {
            expected(
                    browser()
                            .fromIp("203.0.113.10")
                            .post("/api/public/messages", submission("", "x", "DONOR", "", "FR")),
                    HttpStatus.UNPROCESSABLE_CONTENT);
        }

        var response = browser().fromIp("203.0.113.10").post("/api/public/messages", validSubmission());

        expected(response, HttpStatus.CREATED);
        assertThat(count()).isZero();
    }

    @Test
    void sameContactAndTextWithinTenMinutesIsStoredOnce() {
        expected(browser().fromIp("203.0.113.20").post("/api/public/messages", validSubmission()), HttpStatus.CREATED);
        expected(browser().fromIp("203.0.113.21").post("/api/public/messages", validSubmission()), HttpStatus.CREATED);

        assertThat(count()).isEqualTo(1);
    }

    @Test
    void phoneContactIsNormalizedAndArabicDigitsAccepted() {
        var body = submission("Oumar", "٢٢ ٣٣ ٤٤ ٥٥", "FUTURE_VOLUNTEER", LONG_TEXT, "AR");

        expected(browser().post("/api/public/messages", body), HttpStatus.CREATED);

        assertThat(jdbc.queryForMap("select contact, contact_type from message"))
                .containsEntry("contact", "+22222334455")
                .containsEntry("contact_type", "PHONE");
    }

    @Test
    void classicFormPostRedirectsToTheContactSectionInTheFormLanguage() {
        var fields = Map.of(
                "name", "Mariem S.",
                "contact", "mariem@exemple.test",
                "profile", "DONOR",
                "text", LONG_TEXT,
                "language", "AR");

        var response = browser().postForm("/api/public/messages", fields);

        expected(response, HttpStatus.SEE_OTHER);
        assertThat(response.header("Location")).isEqualTo("http://localhost:4200/ar?contact=sent#contact-form");
        assertThat(count()).isEqualTo(1);
    }

    @Test
    void classicFormPostWithInvalidFieldsRedirectsWithAnErrorAndStoresNothing() {
        var fields = Map.of("name", "M", "contact", "x", "profile", "DONOR", "text", "court", "language", "FR");

        var response = browser().postForm("/api/public/messages", fields);

        expected(response, HttpStatus.SEE_OTHER);
        assertThat(response.header("Location")).isEqualTo("http://localhost:4200/fr?contact=error#contact-form");
        assertThat(count()).isZero();
    }

    @Test
    void redirectLanguageIsBoundedToFrOrAr() {
        var fields =
                Map.of("name", "M", "contact", "x", "profile", "DONOR", "text", "court", "language", "//evil.test");

        var response = browser().postForm("/api/public/messages", fields);

        assertThat(response.header("Location")).startsWith("http://localhost:4200/fr?contact=");
    }

    @Test
    void logsNeverContainTheMessageContent(CapturedOutput output) {
        var body = submission(
                "Visiteur Inconnu", "inconnu@exemple.test", "DONOR", "Contenu strictement privé du message", "FR");

        expected(browser().post("/api/public/messages", body), HttpStatus.CREATED);
        expected(
                browser().post("/api/public/messages", submission("", "inconnu@exemple.test", "DONOR", "", "FR")),
                HttpStatus.UNPROCESSABLE_CONTENT);

        assertThat(output)
                .doesNotContain("Visiteur Inconnu")
                .doesNotContain("inconnu@exemple.test")
                .doesNotContain("strictement privé");
    }
}
