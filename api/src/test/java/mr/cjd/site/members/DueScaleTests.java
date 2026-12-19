package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 014, US2 et SPEC 022, US3 : barème par catégorie et mensualités particulières (maquette « BO · Cotisations »). */
class DueScaleTests extends MembersIntegrationTest {

    @Test
    void withoutScaleAmountIsUnknownAndNobodyIsLate() {
        var treasurer = openSession("TREASURER").browser();
        var id = member(treasurer, "Oumar");
        var overview = overview(treasurer, currentYear());
        assertThat(overview.get("amountKnown").asBoolean()).isFalse();
        assertThat(overview.get("counts").get("late").asLong()).isZero();
        assertThat(lineOf(overview, id).get("status").asString()).isEqualTo("UNKNOWN_AMOUNT");
        var empty = json(expected(treasurer.get(DUES + "/scales/" + currentYear()), HttpStatus.OK));
        assertThat(empty.get("version").isNull()).isTrue();
        assertThat(empty.get("graceDays").asInt()).isEqualTo(30);
        assertThat(empty.get("amounts").get("STUDENT").isNull()).isTrue();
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
        var path = DUES + "/scales/" + currentYear();
        var fields = scaleFields(Map.of("STUDENT", 500), null);
        for (var grace : new int[] {-1, 31}) {
            fields.put("graceDays", grace);
            expected(admin.put(path, body(fields)), HttpStatus.BAD_REQUEST);
        }
        for (var amount : new Object[] {0, -5, 12.5}) {
            expected(admin.put(path, body(scaleFields(Map.of("STUDENT", amount), null))), HttpStatus.BAD_REQUEST);
        }
        expected(admin.put(path, body(scaleFields(Map.of(), null))), HttpStatus.BAD_REQUEST);
        expected(admin.put(path, "{}"), HttpStatus.BAD_REQUEST);
        var created = scale(admin, currentYear(), Map.of("STUDENT", 400));
        assertThat(created.get("graceDays").asInt()).isEqualTo(30);
        assertThat(created.get("amounts").get("STUDENT").asLong()).isEqualTo(400);
        assertThat(created.get("amounts").get("BOARD").isNull()).isTrue();
        // Un montant fixé ne se vide pas.
        expected(
                admin.put(path, body(scaleFields(Map.of("BOARD", 300), scaleVersion(admin, currentYear())))),
                HttpStatus.BAD_REQUEST);
    }

    @Test
    void eachCategoryHasItsOwnAmountAndAnEmptyOneStaysUnknown() {
        var admin = openSession("ADMIN").browser();
        var student = member(admin, "Étudiant barème", "STUDENT");
        var active = member(admin, "Actif barème", "ACTIVE_MEMBER");
        var board = member(admin, "Bureau barème", "BOARD");
        scale(admin, pastYear(), Map.of("STUDENT", 200, "ACTIVE_MEMBER", 500));
        var overview = overview(admin, pastYear());
        assertThat(lineOf(overview, student).get("remainingDue").asLong()).isEqualTo(2400);
        assertThat(lineOf(overview, active).get("remainingDue").asLong()).isEqualTo(6000);
        assertThat(lineOf(overview, board).get("status").asString()).isEqualTo("UNKNOWN_AMOUNT");
        assertThat(lineOf(overview, board).get("remainingDue").asLong()).isZero();
        // Autre exercice intact (US3-2).
        assertThat(lineOf(overview(admin, currentYear()), student).get("status").asString())
                .isEqualTo("UNKNOWN_AMOUNT");
        // Une catégorie fixée plus tard vaut pour tous les mois de l'exercice.
        scale(admin, pastYear(), Map.of("STUDENT", 200, "ACTIVE_MEMBER", 500, "BOARD", 100));
        assertThat(lineOf(overview(admin, pastYear()), board)
                        .get("remainingDue")
                        .asLong())
                .isEqualTo(1200);
    }

    @Test
    void staleVersionIsRefused() {
        var admin = openSession("ADMIN").browser();
        var path = DUES + "/scales/" + currentYear();
        scale(admin, currentYear(), Map.of("STUDENT", 200));
        var stale = scaleVersion(admin, currentYear());
        scale(admin, currentYear(), Map.of("STUDENT", 250));
        expected(admin.put(path, body(scaleFields(Map.of("STUDENT", 300), stale))), HttpStatus.CONFLICT);
        expected(admin.put(path, body(scaleFields(Map.of("STUDENT", 300), null))), HttpStatus.CONFLICT);
    }

    @Test
    void legacyAmountIsAlwaysWrittenForThePreviousApi() {
        var admin = openSession("ADMIN").browser();
        var sql = "select amount from due_scale where fiscal_year = ?";
        scale(admin, currentYear(), Map.of("SUPPORTER", 100, "BOARD", 300));
        assertThat(jdbc.queryForObject(sql, Long.class, currentYear())).isEqualTo(300L);
        scale(admin, currentYear(), Map.of("SUPPORTER", 100, "BOARD", 300, "ACTIVE_MEMBER", 500));
        assertThat(jdbc.queryForObject(sql, Long.class, currentYear())).isEqualTo(500L);
    }

    @Test
    void customAmountNeedsAReasonAndZeroPointsToTheExemption() {
        var admin = openSession("ADMIN").browser();
        var id = member(admin, "Moussa");
        var path = DUES + "/" + id + "/" + pastYear() + "/exception";
        expected(admin.put(path, body(Map.of("amount", 20))), HttpStatus.BAD_REQUEST);
        var refused = expected(admin.put(path, body(Map.of("amount", 0, "reason", "x"))), HttpStatus.BAD_REQUEST);
        assertThat(refused.body()).contains("Exempté");
        // Posée avant tout barème : elle vaut pour les douze mois.
        expected(admin.put(path, body(Map.of("amount", 20, "reason", "Étudiant"))), HttpStatus.NO_CONTENT);
        assertThat(lineOf(overview(admin, pastYear()), id).get("due").asLong()).isEqualTo(240);
        scale(admin, pastYear(), 50);
        assertThat(lineOf(overview(admin, pastYear()), id).get("due").asLong()).isEqualTo(240);
        // FR-006 : les douze mois de l'exercice passé, déjà dus, gardent leur montant ; la mensualité suit le barème.
        expected(admin.call("DELETE", path, ""), HttpStatus.NO_CONTENT);
        var line = lineOf(overview(admin, pastYear()), id);
        assertThat(line.get("due").asLong()).isEqualTo(240);
        assertThat(line.get("monthly").asLong()).isEqualTo(50);
    }

    @Test
    void legacyZeroAmountStillReadsAsExemptAndCanBeReplaced() {
        var admin = openSession("ADMIN").browser();
        var id = member(admin, "Reprise 014");
        var path = DUES + "/" + id + "/" + pastYear() + "/exception";
        expected(admin.put(path, body(Map.of("amount", 20, "reason", "Reprise"))), HttpStatus.NO_CONTENT);
        jdbc.update("update due set custom_amount = 0 where member_id = ?::uuid", id.toString());
        jdbc.update("delete from due_month");
        scale(admin, pastYear(), 50);
        var overview = overview(admin, pastYear());
        assertThat(lineOf(overview, id).get("status").asString()).isEqualTo("EXEMPT");
        assertThat(overview.get("counts").get("exempt").asLong()).isEqualTo(1);
        expected(admin.call("DELETE", path, ""), HttpStatus.NO_CONTENT);
        assertThat(lineOf(overview(admin, pastYear()), id).get("due").asLong()).isEqualTo(600);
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
