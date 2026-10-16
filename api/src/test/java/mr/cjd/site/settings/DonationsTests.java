package mr.cjd.site.settings;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US1 : numéros de don (scénarios 1 à 4) et en-tête de cache de l'API publique (R-04). */
class DonationsTests extends SettingsIntegrationTest {

    @Test
    void emptyBankilyNumberShowsPlaceholderInPublicApi() {
        var response = publicItem("fr");

        assertStatus(response, HttpStatus.OK);
        assertThat(response.body()).contains("\"donation_bankily\":{\"placeholder\":\"[NUMÉRO BANKILY]\"}");
    }

    @Test
    void emptyMasrviNumberShowsItsPlaceholder() {
        assertThat(publicItem("fr").body()).contains("\"donation_masrvi\":{\"placeholder\":\"[NUMÉRO MASRVI]\"}");
    }

    @Test
    void savedNumberIsImmediatelyVisibleInPublicApi() {
        // On remplit d'abord le cache avec l'ancienne valeur (repère) : l'enregistrement doit le vider.
        assertThat(publicItem("fr").body()).contains("[NUMÉRO BANKILY]");

        var response = save(admin(), "donation_bankily", "22 33 44 55");

        assertStatus(response, HttpStatus.OK);
        var after = publicItem("fr").body();
        assertThat(after).contains("\"donation_bankily\":{\"value\":\"22334455\",\"display\":\"22 33 44 55\"}");
        assertThat(after).doesNotContain("[NUMÉRO BANKILY]");
    }

    @Test
    void numberWithoutEightDigitsIsRejectedAndNothingIsWritten() {
        var response = save(admin(), "donation_bankily", "2233");

        assertStatus(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(response.body())
                .contains("\"field\":\"donation_bankily\"")
                .contains("Le numéro doit contenir 8 chiffres");
        assertThat(dbValue("donation_bankily")).isNull();
    }

    @Test
    void publicResponsesCarryCacheControlMaxAge30() {
        var response = publicItem("fr");

        assertThat(response.header("Cache-Control")).contains("max-age=30").contains("public");
    }

    @Test
    void languageIsRequiredAndKnown() {
        assertStatus(browser().get("/api/public/settings"), HttpStatus.BAD_REQUEST);
        assertStatus(browser().get("/api/public/settings?lang=en"), HttpStatus.BAD_REQUEST);
    }
}
