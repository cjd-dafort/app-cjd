package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 014, US2 (T021) : barème et cotisations particulières. */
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
    void scaleAppliesToEveryActiveMember() {
        var admin = openSession("ADMIN").browser();
        var a = member(admin, "Aïcha");
        var b = member(admin, "Brahim");
        currentScale(admin, 500);
        var overview = overview(admin, currentYear());
        assertThat(lineOf(overview, a).get("due").asLong()).isEqualTo(500);
        assertThat(lineOf(overview, b).get("status").asString()).isEqualTo("TO_PAY");
        assertThat(overview.get("expected").asLong()).isEqualTo(1000);
        assertThat(auditActions()).contains("due.scale.updated");
    }

    @Test
    void deadlineOutsideTheYearIsRefused() {
        var admin = openSession("ADMIN").browser();
        var year = currentYear();
        expected(
                admin.put(DUES + "/scales/" + year, body(Map.of("amount", 500, "deadline", (year + 3) + "-01-01"))),
                HttpStatus.BAD_REQUEST);
        expected(admin.put(DUES + "/scales/" + year, body(Map.of("amount", 0))), HttpStatus.BAD_REQUEST);
        var created = json(expected(admin.put(DUES + "/scales/" + year, body(Map.of("amount", 400))), HttpStatus.OK));
        assertThat(created.get("deadline").asString()).isEqualTo(year + "-10-01");
    }

    @Test
    void exceptionReplacesScaleAndNeedsAReason() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        var id = member(admin, "Moussa");
        var path = DUES + "/" + id + "/" + currentYear() + "/exception";
        expected(admin.put(path, body(Map.of("amount", 0))), HttpStatus.BAD_REQUEST);
        expected(admin.put(path, body(Map.of("amount", 0, "reason", "Exonération : étudiant"))), HttpStatus.NO_CONTENT);
        var line = lineOf(overview(admin, currentYear()), id);
        assertThat(line.get("due").asLong()).isZero();
        assertThat(line.get("status").asString()).isEqualTo("UP_TO_DATE");
        expected(admin.call("DELETE", path, ""), HttpStatus.NO_CONTENT);
        assertThat(lineOf(overview(admin, currentYear()), id).get("due").asLong())
                .isEqualTo(500);
    }

    @Test
    void changingScaleKeepsRecordedPayments() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        var account = account(admin, "Caisse barème", "CASH", 0);
        var id = member(admin, "Salem");
        expected(pay(admin, id, currentYear(), payment(account, 300)), HttpStatus.CREATED);
        currentScale(admin, 600);
        var line = lineOf(overview(admin, currentYear()), id);
        assertThat(line.get("paid").asLong()).isEqualTo(300);
        assertThat(line.get("remaining").asLong()).isEqualTo(300);
    }
}
