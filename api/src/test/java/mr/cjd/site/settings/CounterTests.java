package mr.cjd.site.settings;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import mr.cjd.site.settings.api.SettingsApi;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** US4 : le nombre de champs obligatoires à compléter (FR-005). */
class CounterTests extends SettingsIntegrationTest {

    @Autowired
    private SettingsApi settings;

    @Test
    void counterCountsEmptyFieldsAndPlaceholders() {
        var admin = admin();
        assertThat(settings.fieldsToComplete()).isEqualTo(15); // base vide : les 15 obligatoires

        assertStatus(save(admin, "donation_bankily", "22334455"), HttpStatus.OK);
        assertThat(settings.fieldsToComplete()).isEqualTo(14);

        // Un repère « […] saisi à la main » reste à compléter.
        assertStatus(save(admin, "registration_receipt", "[À CONFIRMER]"), HttpStatus.OK);
        assertThat(settings.fieldsToComplete()).isEqualTo(14);

        // Les champs facultatifs ne comptent jamais, vides ou non.
        assertStatus(save(admin, "secondary_phone", "33445566"), HttpStatus.OK);
        assertStatus(save(admin, "youtube", "youtube.com/@club"), HttpStatus.OK);
        assertThat(settings.fieldsToComplete()).isEqualTo(14);

        // Vider un champ obligatoire le fait remonter.
        assertStatus(save(admin, "donation_bankily", ""), HttpStatus.OK);
        assertThat(settings.fieldsToComplete()).isEqualTo(15);
    }

    @Test
    void allFilledGivesZero() {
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
        assertStatus(admin().put("/api/admin/settings", batch(values)), HttpStatus.OK);
        // Le logo est le dernier champ : on le renseigne directement en base (son téléversement est testé ailleurs).
        jdbc.update("update setting set value = 'logo/test.png' where key = 'logo'");

        assertThat(settings.fieldsToComplete()).isZero();
    }

    @Test
    void summaryRouteGivesCounterToAdminsOnly() {
        var admin = admin();
        assertStatus(save(admin, "donation_bankily", "22334455"), HttpStatus.OK);

        var response = admin.get("/api/admin/settings/summary");

        assertStatus(response, HttpStatus.OK);
        assertThat(response.body()).isEqualTo("{\"fieldsToComplete\":14}");
        assertThat(browser().get("/api/admin/settings/summary").status()).isEqualTo(401);
        assertThat(openSession("EDITOR")
                        .browser()
                        .get("/api/admin/settings/summary")
                        .status())
                .isEqualTo(403);
    }

    @Test
    void saveResponseGivesNewCounter() {
        var response = save(admin(), "donation_masrvi", "33445566");

        assertThat(response.body()).contains("\"fieldsToComplete\":14");
    }
}
