package mr.cjd.site.settings;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.settings.api.SettingsApi;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** SPEC 013, T009 : numéro Bankily ou Masrvi rappelé par la caisse, vide tant qu'il n'est pas saisi. */
class DonationNumberTests extends SettingsIntegrationTest {

    @Autowired
    private SettingsApi settings;

    @Test
    void numberOfEachMobileMoneyAccountType() {
        var admin = admin();
        assertThat(settings.donationNumber("BANKILY")).isEmpty();

        assertStatus(save(admin, "donation_bankily", "22334455"), HttpStatus.OK);
        assertStatus(save(admin, "donation_masrvi", "33445566"), HttpStatus.OK);

        assertThat(settings.donationNumber("BANKILY")).contains("22334455");
        assertThat(settings.donationNumber("MASRVI")).contains("33445566");
        assertThat(settings.donationNumber("CASH")).isEmpty();
        assertThat(settings.donationNumber("BANK")).isEmpty();
    }

    @Test
    void placeholderCountsAsEmpty() {
        // Repère hérité de l'import initial (la saisie, elle, exige 8 chiffres).
        jdbc.update("update setting set value = '[À CONFIRMER]' where key = 'donation_bankily'");
        assertThat(settings.donationNumber("BANKILY")).isEmpty();
    }
}
