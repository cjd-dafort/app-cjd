package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/**
 * Tableau de bord (SPEC 011) : « Cotisations en retard » du trésorier, même calcul que le filtre « En retard » de
 * l'écran des cotisations (SPEC 014) ; invisible pour l'administrateur et l'éditeur (research R-04).
 */
class DashboardLateDuesTests extends MembersIntegrationTest {

    private JsonNode lateDues(TestHttpClient browser) {
        var dashboard = json(expected(browser.get("/api/admin/dashboard"), HttpStatus.OK));
        for (var item : dashboard.get("todo")) {
            if (item.get("type").asString().equals("LATE_DUES")) {
                return item;
            }
        }
        return null;
    }

    @Test
    @DisplayName("Trésorier : autant de cotisations en retard que le filtre « En retard » de l'exercice courant")
    void treasurerSeesLateDuesLikeTheDuesScreen() {
        var admin = openSession("ADMIN").browser();
        var treasurer = openSession("TREASURER").browser();
        var editor = openSession("EDITOR").browser();
        currentScale(admin, 500);
        for (int i = 0; i < 2; i++) {
            var fields = memberFields("Membre ancien " + i, nextPhone());
            fields.put("joinedOn", LocalDate.now().minusYears(3).toString());
            expected(admin.post(MEMBERS, body(fields)), HttpStatus.CREATED);
        }
        // Au tout début de l'exercice, aucun mois n'est encore échu : le calcul du tableau de bord suit l'écran.
        int expectedLate = json(expected(
                        admin.get(DUES + "?fiscalYear=" + currentYear() + "&status=LATE"), HttpStatus.OK))
                .get("lines")
                .size();

        var item = lateDues(treasurer);

        if (expectedLate == 0) {
            assertThat(item).isNull();
        } else {
            assertThat(item).isNotNull();
            assertThat(item.get("count").asInt()).isEqualTo(expectedLate);
            assertThat(item.get("period").asString()).isEqualTo(currentYear() + "-" + (currentYear() + 1));
        }
        assertThat(lateDues(admin)).isNull();
        assertThat(lateDues(editor)).isNull();
    }

    @Test
    @DisplayName("SPEC 030 : relances en retard ou partielles, pour le trésorier et l'administrateur")
    void duesToRemindIncludePartialOnes() {
        var admin = openSession("ADMIN").browser();
        var treasurer = openSession("TREASURER").browser();
        var editor = openSession("EDITOR").browser();
        currentScale(admin, 500);
        var fields = memberFields("Membre ancien", nextPhone());
        fields.put("joinedOn", LocalDate.now().minusYears(3).toString());
        expected(admin.post(MEMBERS, body(fields)), HttpStatus.CREATED);
        var lines = json(expected(admin.get(DUES + "?fiscalYear=" + currentYear()), HttpStatus.OK))
                .get("lines");
        int behind = 0;
        for (var line : lines) {
            var status = line.get("status").asString();
            behind += status.equals("LATE") || status.equals("PARTIAL") ? 1 : 0;
        }

        for (var browser : java.util.List.of(admin, treasurer)) {
            assertThat(count(browser, "DUES_TO_REMIND")).isEqualTo(behind);
        }
        assertThat(count(editor, "DUES_TO_REMIND")).isZero();
    }

    private int count(TestHttpClient browser, String type) {
        var dashboard = json(expected(browser.get("/api/admin/dashboard"), HttpStatus.OK));
        for (var item : dashboard.get("todo")) {
            if (item.get("type").asString().equals(type)) {
                return item.get("count").asInt();
            }
        }
        return 0;
    }
}
