package mr.cjd.site.settings;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US5 : chaque champ modifié laisse une trace ; les champs sensibles sans leurs valeurs (FR-006, SC-004). */
class SettingsAuditLogTests extends SettingsIntegrationTest {

    private List<Map<String, Object>> auditLog() {
        return jdbc.queryForList("select user_id, action, content_type, content_id, label, created_at from audit_log"
                + " where content_type = 'setting' order by id");
    }

    @Test
    void everyModifiedFieldProducesAuditEntry() {
        var session = openSession("ADMIN");
        var values = new LinkedHashMap<String, String>();
        values.put("secondary_phone", "33 44 55 66");
        values.put("donation_beneficiary", "Club de test");

        assertStatus(session.browser().put("/api/admin/settings", batch(values)), HttpStatus.OK);

        var rows = auditLog();
        assertThat(rows).hasSize(2);
        assertThat(rows).allSatisfy(l -> {
            assertThat(l.get("action")).isEqualTo("SETTING_UPDATED");
            assertThat(l.get("content_type")).isEqualTo("setting");
            assertThat(l.get("user_id")).isEqualTo(session.id());
            assertThat(l.get("created_at")).isNotNull();
        });
        assertThat(rows.stream().map(l -> l.get("content_id")))
                .containsExactlyInAnyOrder("secondary_phone", "donation_beneficiary");
        assertThat(rows.stream().map(l -> (String) l.get("label")))
                .containsExactlyInAnyOrder(
                        "Second téléphone : (vide) → 33445566", "Nom du bénéficiaire : (vide) → Club de test");
    }

    @Test
    void oldValueIsRecordedAtNextChange() {
        var admin = admin();
        save(admin, "secondary_phone", "33445566");
        save(admin, "secondary_phone", "44556677");
        save(admin, "secondary_phone", "");

        assertThat(auditLog().stream().map(l -> (String) l.get("label")))
                .containsExactly(
                        "Second téléphone : (vide) → 33445566",
                        "Second téléphone : 33445566 → 44556677",
                        "Second téléphone : 44556677 → (vide)");
    }

    @Test
    void sensitiveFieldDoesNotRecordItsValues() throws Exception {
        var admin = admin();
        var values = new LinkedHashMap<String, String>();
        values.put("email_public", "public-secret@exemple.test");
        values.put("messages_recipient_email", "messages-secret@exemple.test");
        assertStatus(admin.put("/api/admin/settings", batch(values)), HttpStatus.OK);
        var image = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(20, 20, BufferedImage.TYPE_INT_RGB), "png", image);
        assertStatus(
                admin.postFile("/api/admin/settings/logo", "file", "l.png", "image/png", image.toByteArray()),
                HttpStatus.OK);

        var labels = auditLog().stream().map(l -> (String) l.get("label")).toList();

        assertThat(labels)
                .containsExactlyInAnyOrder(
                        "Adresse e-mail publique modifié",
                        "Adresse de réception des messages du formulaire modifié",
                        "Logo modifié");
        assertThat(String.join(" ", labels)).doesNotContain("secret", "@", "logo/", ".png");
    }

    @Test
    void noChangeNoEntry() {
        var admin = admin();
        save(admin, "main_phone", "22334455");
        var before = auditLog().size();

        save(admin, "main_phone", "22334455"); // identique
        save(admin, "main_phone", "22 33 44 55"); // identique après normalisation
        save(admin, "secondary_phone", ""); // déjà vide

        assertThat(auditLog()).hasSize(before);
    }

    @Test
    void invalidBatchWritesNothingToAuditLog() {
        var values = new LinkedHashMap<String, String>();
        values.put("main_phone", "22334455");
        values.put("donation_bankily", "12");

        assertStatus(admin().put("/api/admin/settings", batch(values)), HttpStatus.UNPROCESSABLE_CONTENT);

        assertThat(auditLog()).isEmpty();
    }

    @Test
    void detailCarriesFieldNameAndBothValuesUnlessSensitive() {
        var admin = admin();
        save(admin, "creation_date", "2015-03-02");
        save(admin, "donation_beneficiary", "Club de test");
        save(admin, "donation_beneficiary", "Club des Jeunes");
        save(admin, "email_public", "secret@exemple.test");

        assertThat(journal("SETTING_UPDATED"))
                .containsExactly(
                        "Date de création | : (vide) → 2 mars 2015",
                        "Nom du bénéficiaire | : (vide) → Club de test",
                        "Nom du bénéficiaire | : Club de test → Club des Jeunes",
                        "Adresse e-mail publique | modifié");
    }
}
