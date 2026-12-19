package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 014, US2 (T021) : barème mensuel et mensualités particulières (maquette « BO · Cotisations »). */
class DueScaleTests extends MembersIntegrationTest {

    @Test
    void withoutScaleAmountIsUnknownAndNobodyIsLate() {
        var treasurer = openSession("TREASURER").browser();
        var id = member(treasurer, "Oumar");
        var overview = overview(treasurer, currentYear());
        assertThat(overview.get("amountKnown").asBoolean()).isFalse();
        assertThat(overview.get("counts").get("late").asLong()).isZero();
        assertThat(lineOf(overview, id).get("status").asString()).isEqualTo("UNKNOWN_AMOUNT");
        expected(treasurer.get(DUES + "/scales/" + currentYear()), HttpStatus.NOT_FOUND);
    }

    @Test
    void monthlyScaleAppliesToEveryActiveMember() {
        var admin = openSession("ADMIN").browser();
        var a = member(admin, "Aïcha");
        var b = member(admin, "Brahim");
        scale(admin, pastYear(), 50);
        var overview = overview(admin, pastYear());
        var line = lineOf(overview, a);
        assertThat(line.get("monthly").asLong()).isEqualTo(50);
        assertThat(line.get("due").asLong()).isEqualTo(600);
        assertThat(line.get("months").size()).isEqualTo(12);
        assertThat(line.get("months").get(0).get("state").asString()).isEqualTo("DUE");
        assertThat(lineOf(overview, b).get("status").asString()).isEqualTo("LATE");
        assertThat(overview.get("expected").asLong()).isEqualTo(1200);
        assertThat(overview.get("expectedToDate").asLong()).isEqualTo(1200);
        assertThat(overview.get("remainingDue").asLong()).isEqualTo(1200);
        assertThat(auditActions()).contains("due.scale.updated");
    }

    @Test
    void futureMonthsAreUpcomingAndNothingIsDue() {
        var admin = openSession("ADMIN").browser();
        var id = member(admin, "Khadija");
        scale(admin, currentYear() + 1, 50);
        var line = lineOf(overview(admin, currentYear() + 1), id);
        assertThat(line.get("status").asString()).isEqualTo("UP_TO_DATE");
        assertThat(line.get("months").get(0).get("state").asString()).isEqualTo("UPCOMING");
        assertThat(line.get("remainingDue").asLong()).isZero();
    }

    @Test
    void invalidScaleIsRefusedAndGraceDefaultsToThirtyDays() {
        var admin = openSession("ADMIN").browser();
        var year = currentYear();
        expected(
                admin.put(DUES + "/scales/" + year, body(Map.of("amount", 500, "graceDays", 31))),
                HttpStatus.BAD_REQUEST);
        expected(admin.put(DUES + "/scales/" + year, body(Map.of("amount", 0))), HttpStatus.BAD_REQUEST);
        var created = json(expected(admin.put(DUES + "/scales/" + year, body(Map.of("amount", 400))), HttpStatus.OK));
        assertThat(created.get("graceDays").asInt()).isEqualTo(30);
        assertThat(created.get("amount").asLong()).isEqualTo(400);
    }

    @Test
    void exemptionNeedsAReasonAndShowsExemptMonths() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), 50);
        var id = member(admin, "Moussa");
        var path = DUES + "/" + id + "/" + pastYear() + "/exception";
        expected(admin.put(path, body(Map.of("amount", 0))), HttpStatus.BAD_REQUEST);
        expected(admin.put(path, body(Map.of("amount", 0, "reason", "Décision du bureau"))), HttpStatus.NO_CONTENT);
        var overview = overview(admin, pastYear());
        var line = lineOf(overview, id);
        assertThat(line.get("status").asString()).isEqualTo("EXEMPT");
        assertThat(line.get("months").get(5).get("state").asString()).isEqualTo("EXEMPT");
        assertThat(overview.get("counts").get("exempt").asLong()).isEqualTo(1);
        expected(admin.put(path, body(Map.of("amount", 20, "reason", "Étudiant"))), HttpStatus.NO_CONTENT);
        // SPEC 022, FR-006 : les douze mois de l'exercice passé sont déjà dus, ils gardent leur montant (12 x 50).
        assertThat(lineOf(overview(admin, pastYear()), id).get("due").asLong()).isEqualTo(600);
        expected(admin.call("DELETE", path, ""), HttpStatus.NO_CONTENT);
        assertThat(lineOf(overview(admin, pastYear()), id).get("monthly").asLong())
                .isEqualTo(50);
    }

    @Test
    void changingScaleKeepsRecordedPayments() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), 50);
        var account = account(admin, "Caisse barème", "CASH", 0);
        var id = member(admin, "Salem");
        expected(pay(admin, id, pastYear(), payment(account, 30)), HttpStatus.CREATED);
        scale(admin, pastYear(), 60);
        var line = lineOf(overview(admin, pastYear()), id);
        assertThat(line.get("paid").asLong()).isEqualTo(30);
        // SPEC 022, FR-006 : les mois déjà dus gardent leur ancien montant (12 x 50 - 30).
        assertThat(line.get("remainingDue").asLong()).isEqualTo(570);
        assertThat(line.get("status").asString()).isEqualTo("PARTIAL");
    }
}
