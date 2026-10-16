package mr.cjd.site.settings;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US2 : coordonnées, identité et réseaux (scénarios 1 à 4), FR-003, FR-008, FR-012, SC-002. */
class ContactDetailsTests extends SettingsIntegrationTest {

    @Test
    void firstPhoneIsExposedInPublicApi() {
        assertStatus(save(admin(), "main_phone", "+222 49 44 58 21"), HttpStatus.OK);

        assertThat(publicItem("fr").body())
                .contains("\"main_phone\":{\"value\":\"49445821\",\"display\":\"49 44 58 21\"}");
    }

    @Test
    void emptyYoutubeIsAbsentFromPublicApi() {
        var admin = admin();
        assertThat(publicItem("fr").body()).doesNotContain("youtube");

        assertStatus(save(admin, "youtube", "youtube.com/@club"), HttpStatus.OK);
        assertThat(publicItem("fr").body()).contains("\"youtube\":{\"value\":\"https://youtube.com/@club\"}");

        assertStatus(save(admin, "youtube", ""), HttpStatus.OK);
        assertThat(publicItem("fr").body()).doesNotContain("youtube");
        assertThat(dbValue("youtube")).isNull();
    }

    @Test
    void emptyRequiredFieldShowsItsPlaceholder() {
        assertThat(publicItem("fr").body()).contains("\"email_public\":{\"placeholder\":\"[E-MAIL PUBLIC]\"}");

        assertStatus(save(admin(), "email_public", "Contact@Exemple.test"), HttpStatus.OK);

        assertThat(publicItem("fr").body()).contains("\"email_public\":{\"value\":\"contact@exemple.test\"}");
    }

    @Test
    void urlWithoutSchemeIsCompletedAndInconsistentDomainGivesWarning() {
        var admin = admin();
        var values = new LinkedHashMap<String, String>();
        values.put("facebook", "facebook.com/club");
        values.put("linkedin", "facebook.com/club"); // lien Facebook dans le champ LinkedIn

        var response = admin.put("/api/admin/settings", batch(values));

        assertStatus(response, HttpStatus.OK);
        assertThat(response.body())
                .contains(
                        "\"warnings\":[{\"field\":\"linkedin\",\"message\":\"Ce lien ne semble pas être une page LinkedIn\"}]");
        assertThat(dbValue("facebook")).isEqualTo("https://facebook.com/club");
        assertThat(dbValue("linkedin")).isEqualTo("https://facebook.com/club"); // enregistré malgré l'avertissement
    }

    @Test
    void dangerousWebAddressIsRejected() {
        var response = save(admin(), "facebook", "javascript:alert(1)");

        assertStatus(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(response.body()).contains("\"field\":\"facebook\"").contains("Adresse web invalide");
        assertThat(dbValue("facebook")).isNull();
    }

    @Test
    void nameAndHeadquartersAreResolvedInRequestedLanguage() {
        var values = new LinkedHashMap<String, String>();
        values.put("headquarters_fr", "Nouakchott");
        values.put("name_fr", "Club des Jeunes de Dafort");
        values.put("name_ar", "نادي شباب دافور");
        assertStatus(admin().put("/api/admin/settings", batch(values)), HttpStatus.OK);

        var fr = publicItem("fr").body();
        assertThat(fr)
                .contains("\"headquarters\":{\"value\":\"Nouakchott\"}")
                .contains("\"name\":{\"value\":\"Club des Jeunes de Dafort\"}")
                .doesNotContain("headquarters_fr", "headquarters_ar", "name_fr", "name_ar");
        var ar = publicItem("ar").body();
        // Le nom arabe est renseigné ; le siège arabe est vide : repère, jamais la valeur française.
        assertThat(ar)
                .contains("\"name\":{\"value\":\"نادي شباب دافور\"}")
                .contains("\"headquarters\":{\"placeholder\":\"[SIÈGE]\"}");
        assertThat(ar).doesNotContain("Nouakchott");
    }

    @Test
    void creationDateIsValidatedAndFutureRejected() {
        var admin = admin();
        assertStatus(save(admin, "creation_date", "2025-03-14"), HttpStatus.OK);
        assertThat(publicItem("fr").body()).contains("\"creation_date\":{\"value\":\"2025-03-14\"}");

        var future = save(admin, "creation_date", "2999-01-01");
        assertStatus(future, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(future.body()).contains("Date invalide");
    }

    @Test
    void placeholderStoredAsValueIsNotShownPublicly() {
        // Un administrateur qui saisit lui-même « [À CONFIRMER] » ne doit pas voir ce texte passer pour une vraie
        // valeur.
        assertStatus(save(admin(), "registration_receipt", "[À CONFIRMER]"), HttpStatus.OK);

        assertThat(publicItem("fr").body())
                .contains("\"registration_receipt\":{\"placeholder\":\"[N° DE RÉCÉPISSÉ]\"}");
    }

    @Test
    void noPlaceholderWhenAllRequiredAreFilled() {
        var values = new LinkedHashMap<String, String>();
        values.put("donation_bankily", "22334455");
        values.put("donation_masrvi", "33445566");
        values.put("donation_beneficiary", "Bénéficiaire de test");
        values.put("main_phone", "44556677");
        values.put("email_public", "public@exemple.test");
        values.put("headquarters_fr", "Siège de test");
        values.put("headquarters_ar", "مقر");
        values.put("name_fr", "Nom de test");
        values.put("name_ar", "اسم");
        values.put("registration_receipt", "RECEPISSE-TEST");
        values.put("creation_date", "2025-03-14");
        values.put("facebook", "facebook.com/test");
        values.put("linkedin", "linkedin.com/company/test");
        values.put("messages_recipient_email", "messages@exemple.test");
        var admin = admin();
        assertStatus(admin.put("/api/admin/settings", batch(values)), HttpStatus.OK);
        // Le logo est le seul champ restant (téléversement séparé) : tant qu'il manque, un seul repère subsiste.
        assertThat(publicItem("fr").body()).containsOnlyOnce("[").contains("[LOGO]");
        assertThat(admin.get("/api/admin/settings").body()).contains("\"fieldsToComplete\":1");

        for (var language : new String[] {"fr", "ar"}) {
            assertThat(publicItem(language).body())
                    .doesNotContain("\"placeholder\":\"[DON", "[NUMÉRO", "[SIÈGE]", "[E-MAIL");
        }
    }

    @Test
    void fullPublicResponseStaysSmall() {
        var values = new LinkedHashMap<String, String>();
        values.put("donation_bankily", "22334455");
        values.put("donation_masrvi", "33445566");
        values.put("donation_beneficiary", "Bénéficiaire de test");
        values.put("main_phone", "44556677");
        values.put("secondary_phone", "22334455");
        values.put("email_public", "public@exemple.test");
        values.put("headquarters_fr", "Siège de test");
        values.put("name_fr", "Nom de test");
        values.put("registration_receipt", "RECEPISSE-TEST");
        values.put("creation_date", "2025-03-14");
        values.put("facebook", "facebook.com/test");
        values.put("linkedin", "linkedin.com/company/test");
        values.put("youtube", "youtube.com/@test");
        assertStatus(admin().put("/api/admin/settings", batch(values)), HttpStatus.OK);

        // Constitution III (sobre en données) : moins de 2 Ko, même tout renseigné.
        assertThat(publicItem("fr").body().getBytes(java.nio.charset.StandardCharsets.UTF_8).length)
                .isLessThan(2048);
    }
}
