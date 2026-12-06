package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 014, US4 (T032) : compteurs, retards, total encaissé égal à la caisse (SC-002), export. */
class DueOverviewTests extends MembersIntegrationTest {

    @Test
    void tenMembersThreeLate() {
        var admin = openSession("ADMIN").browser();
        // Exercice précédent : ses douze mois sont échus, les impayés sont « En retard ».
        int year = pastYear();
        scale(admin, year, 50);
        var account = account(admin, "Caisse suivi", "CASH", 0);
        var members = new ArrayList<UUID>();
        for (int i = 0; i < 10; i++) {
            members.add(member(admin, "Membre " + i));
        }
        for (int i = 0; i < 7; i++) {
            expected(pay(admin, members.get(i), year, payment(account, 600)), HttpStatus.CREATED);
        }
        var overview = overview(admin, year);
        assertThat(overview.get("counts").get("upToDate").asLong()).isEqualTo(7);
        assertThat(overview.get("counts").get("late").asLong()).isEqualTo(3);
        assertThat(overview.get("collected").asLong()).isEqualTo(4200);
        assertThat(overview.get("expected").asLong()).isEqualTo(6000);
        assertThat(overview.get("remainingDue").asLong()).isEqualTo(1800);
        var late = json(expected(admin.get(DUES + "?fiscalYear=" + year + "&status=LATE"), HttpStatus.OK));
        assertThat(late.get("lines").size()).isEqualTo(3);
    }

    @Test
    void collectedEqualsDueIncomesInCashbook() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        var account = account(admin, "Caisse SC-002", "CASH", 0);
        var a = member(admin, "A");
        var b = member(admin, "B");
        expected(pay(admin, a, currentYear(), payment(account, 500)), HttpStatus.CREATED);
        var cancelled = json(expected(pay(admin, b, currentYear(), payment(account, 200)), HttpStatus.CREATED));
        expected(
                admin.post(
                        DUES + "/payments/" + cancelled.get(0).get("id").asString() + "/cancel",
                        "{\"reason\":\"erreur\"}"),
                HttpStatus.NO_CONTENT);
        expected(pay(admin, b, currentYear(), payment(account, 100)), HttpStatus.CREATED);
        assertThat(overview(admin, currentYear()).get("collected").asLong())
                .isEqualTo(dueIncomes())
                .isEqualTo(600);
    }

    @Test
    void exportIsCsvAndLogged() {
        var treasurer = openSession("TREASURER").browser();
        member(treasurer, "Export Un");
        var response = expected(treasurer.get(DUES + "/export.csv?fiscalYear=" + currentYear()), HttpStatus.OK);
        var csv = new String(response.body().getBytes(StandardCharsets.UTF_8), StandardCharsets.UTF_8);
        assertThat(csv)
                .contains("Membre")
                .contains("Statut")
                .contains("Catégorie")
                .contains("sept.")
                .contains("Export Un");
        assertThat(auditActions()).contains("due.export");
    }
}
