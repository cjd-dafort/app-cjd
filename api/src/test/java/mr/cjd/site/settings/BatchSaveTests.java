package mr.cjd.site.settings;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-009 : enregistrement atomique ; clés inconnues ; auteur et date ; enregistrements simultanés. */
class BatchSaveTests extends SettingsIntegrationTest {

    @Test
    void batchWithOneErrorWritesNothing() {
        var values = new LinkedHashMap<String, String>();
        values.put("donation_masrvi", "33445566"); // valide
        values.put("donation_bankily", "123"); // invalide
        values.put("donation_beneficiary", "Club"); // valide

        var response = admin().put("/api/admin/settings", batch(values));

        assertStatus(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(response.body())
                .contains("\"field\":\"donation_bankily\"")
                .doesNotContain("\"field\":\"donation_masrvi\"");
        assertThat(dbValue("donation_masrvi")).isNull();
        assertThat(dbValue("donation_beneficiary")).isNull();
    }

    @Test
    void unknownKeyIsRejected() {
        var response = save(admin(), "unknown", "x");

        assertStatus(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(response.body()).contains("\"field\":\"unknown\"").contains("Paramètre inconnu");
    }

    @Test
    void logoKeyIsRejectedInPut() {
        var response = save(admin(), "logo", "logo/x.png");

        assertStatus(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(response.body()).contains("\"field\":\"logo\"");
        assertThat(dbValue("logo")).isNull();
    }

    @Test
    void emptyLogoAddressNeverGoesThroughBatch() {
        var admin = admin();
        jdbc.update("update setting set value = 'logo/ancien.png' where key = 'logo'");

        for (var empty : new String[] {"", null}) {
            var response = save(admin, "logo", empty);
            assertStatus(response, HttpStatus.UNPROCESSABLE_CONTENT);
            assertThat(response.body()).contains("\"field\":\"logo\"");
        }
        assertThat(dbValue("logo")).isEqualTo("logo/ancien.png");
    }

    @Test
    void emptyBatchIsRejected() {
        assertStatus(admin().put("/api/admin/settings", "{\"values\":{}}"), HttpStatus.BAD_REQUEST);
    }

    @Test
    void authorAndDateChangeOnlyForActuallyModifiedKeys() {
        var session = openSession("ADMIN");
        assertStatus(save(session.browser(), "donation_masrvi", "33445566"), HttpStatus.OK);
        var after = jdbc.queryForMap("select updated_by, updated_at from setting where key = 'donation_masrvi'");
        assertThat(after.get("updated_by")).isEqualTo(session.id());
        assertThat(after.get("updated_at")).isNotNull();
        assertThat(jdbc.queryForObject(
                        "select updated_by from setting where key = 'donation_bankily'", java.util.UUID.class))
                .isNull();

        // Même valeur (après normalisation) : rien ne change, y compris l'auteur.
        var other = openSession("ADMIN");
        assertStatus(save(other.browser(), "donation_masrvi", "33 44 55 66"), HttpStatus.OK);
        assertThat(jdbc.queryForObject(
                        "select updated_by from setting where key = 'donation_masrvi'", java.util.UUID.class))
                .isEqualTo(session.id());
    }

    @Test
    void twoConcurrentSavesLastOneWins() throws Exception {
        var a = admin();
        var b = admin();
        var barrier = new CyclicBarrier(2);
        var pool = Executors.newFixedThreadPool(2);
        try {
            var fa = pool.submit(() -> {
                barrier.await();
                return save(a, "main_phone", "22000001");
            });
            var fb = pool.submit(() -> {
                barrier.await();
                return save(b, "main_phone", "22000002");
            });
            assertStatus(fa.get(30, TimeUnit.SECONDS), HttpStatus.OK);
            assertStatus(fb.get(30, TimeUnit.SECONDS), HttpStatus.OK);
        } finally {
            pool.shutdownNow();
        }
        // Aucune erreur : la valeur finale est l'une des deux, la dernière validée.
        assertThat(dbValue("main_phone")).isIn("22000001", "22000002");
    }
}
