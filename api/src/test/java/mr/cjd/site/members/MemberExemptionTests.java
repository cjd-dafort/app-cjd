package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.cashbook.api.FiscalYear;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/**
 * SPEC 022, US4 : catégorie, langue et exemption d'un membre. L'exercice courant est lu avec un délai de 0 jour : un mois
 * commencé avant aujourd'hui est dû.
 */
class MemberExemptionTests extends MembersIntegrationTest {

    /** Rang du mois courant dans l'exercice (0 = septembre). */
    private static int currentMonth() {
        return (int) ChronoUnit.MONTHS.between(
                new FiscalYear(currentYear()).firstDay(), LocalDate.now().withDayOfMonth(1));
    }

    private static String state(JsonNode line, int month) {
        return line.get("months").get(month).get("state").asString();
    }

    private static Map<String, Object> removal(boolean mistake) {
        var fields = new LinkedHashMap<String, Object>();
        fields.put("exemption", null);
        if (mistake) {
            fields.put("exemptionMistake", true);
        }
        return fields;
    }

    private JsonNode line(TestHttpClient browser, int year, UUID id) {
        return lineOf(overview(browser, year), id);
    }

    @Test
    void languageAndCategoryAreStoredWithFrenchByDefault() {
        var treasurer = openSession("TREASURER").browser();
        var id = member(treasurer, "Langue");
        var detail = memberDetail(treasurer, id);
        assertThat(detail.get("preferredLanguage").asString()).isEqualTo("FR");
        assertThat(detail.get("exemption").isNull()).isTrue();
        expected(editMember(treasurer, id, Map.of("preferredLanguage", "AR", "category", "STUDENT")), HttpStatus.OK);
        detail = memberDetail(treasurer, id);
        assertThat(detail.get("preferredLanguage").asString()).isEqualTo("AR");
        assertThat(detail.get("category").asString()).isEqualTo("STUDENT");
        // Champ absent : la langue ne change pas.
        expected(editMember(treasurer, id, Map.of("notes", "Sans langue")), HttpStatus.OK);
        assertThat(memberDetail(treasurer, id).get("preferredLanguage").asString())
                .isEqualTo("AR");
        assertThat(auditActions()).contains("member.language.updated", "member.category.updated");
    }

    @Test
    void exemptionNeedsAReason() {
        var admin = openSession("ADMIN").browser();
        var id = member(admin, "Sans motif");
        for (var reason : new String[] {"", "   ", "x".repeat(501)}) {
            expected(editMember(admin, id, Map.of("exemption", Map.of("reason", reason))), HttpStatus.BAD_REQUEST);
        }
        expected(editMember(admin, id, Map.of("exemption", Map.of())), HttpStatus.BAD_REQUEST);
        assertThat(memberDetail(admin, id).get("exemption").isNull()).isTrue();
    }

    @Test
    void exemptMemberOwesNothingAndPastYearsKeepTheirDebt() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), 50);
        currentScale(admin, 50);
        var account = account(admin, "Caisse exemption", "CASH", 0);
        var id = member(admin, "Exempté");
        // Un mois payé, un mois partiel.
        expected(pay(admin, id, currentYear(), payment(account, 70)), HttpStatus.CREATED);

        exempt(admin, id);

        var overview = overview(admin, currentYear());
        var line = lineOf(overview, id);
        assertThat(line.get("status").asString()).isEqualTo("EXEMPT");
        assertThat(line.get("remainingDue").asLong()).isZero();
        assertThat(state(line, 0)).isEqualTo("PAID");
        assertThat(state(line, 1)).isEqualTo("EXEMPT");
        assertThat(state(line, 11)).isEqualTo("EXEMPT");
        // La part versée du mois partiel reste encaissée.
        assertThat(line.get("paid").asLong()).isEqualTo(70);
        assertThat(overview.get("collected").asLong()).isEqualTo(70);
        assertThat(overview.get("counts").get("late").asLong()).isZero();
        assertThat(overview.get("counts").get("exempt").asLong()).isEqualTo(1);
        // US4-7 : l'exercice précédent reste dû ; l'exercice suivant est couvert.
        assertThat(line(admin, pastYear(), id).get("status").asString()).isEqualTo("LATE");
        assertThat(line(admin, pastYear(), id).get("remainingDue").asLong()).isEqualTo(600);
        assertThat(line(admin, currentYear() + 1, id).get("status").asString()).isEqualTo("EXEMPT");
        // Le motif n'entre pas au journal.
        assertThat(auditActions()).contains("member.exemption.set");
        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where label like '%Décision du bureau%'", Long.class))
                .isZero();
    }

    @Test
    void ordinaryRemovalKeepsThePreviousMonthsExempt() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 50);
        var id = member(admin, "Retrait ordinaire");
        exempt(admin, id);

        expected(editMember(admin, id, removal(false)), HttpStatus.OK);

        var line = line(admin, currentYear(), id);
        for (int i = 0; i < 12; i++) {
            if (i < currentMonth()) {
                assertThat(state(line, i)).as("mois " + i).isEqualTo("EXEMPT");
            } else {
                assertThat(state(line, i)).as("mois " + i).isNotEqualTo("EXEMPT");
                assertThat(line.get("months").get(i).get("due").asLong()).isEqualTo(50);
            }
        }
        assertThat(memberDetail(admin, id).get("exemption").isNull()).isTrue();
        assertThat(auditActions()).contains("member.exemption.removed");
    }

    @Test
    void removalOfAnOldExemptionCoversEveryYearSinceItWasSet() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), 50);
        currentScale(admin, 50);
        var id = member(admin, "Exemption ancienne");
        exempt(admin, id);
        jdbc.update(
                "update member set exempt_since = ? where id = ?::uuid",
                java.sql.Date.valueOf(new FiscalYear(pastYear()).firstDay().plusMonths(2)),
                id.toString());

        // Posée lors d'un exercice antérieur : plus d'annulation « par erreur ».
        var refused = expected(editMember(admin, id, removal(true)), HttpStatus.CONFLICT);
        assertThat(json(refused).get("code").asString()).isEqualTo("EXEMPTION_OLD");

        expected(editMember(admin, id, removal(false)), HttpStatus.OK);
        assertThat(line(admin, pastYear(), id).get("status").asString()).isEqualTo("EXEMPT");
        assertThat(state(line(admin, currentYear(), id), 11)).isEqualTo("UPCOMING");
    }

    @Test
    void mistakenExemptionIsCancelledWithTheFormerAmounts() {
        var admin = openSession("ADMIN").browser();
        var year = currentYear();
        var fields = scaleFields(Map.of("ACTIVE_MEMBER", 50), null);
        fields.put("graceDays", 0);
        expected(admin.put(DUES + "/scales/" + year, body(fields)), HttpStatus.OK);
        var id = member(admin, "Erreur");
        var before = line(admin, year, id);
        exempt(admin, id);
        // Le barème change pendant l'exemption : les mois déjà dus retrouvent quand même leur ancien montant.
        var next = scaleFields(Map.of("ACTIVE_MEMBER", 80), scaleVersion(admin, year));
        next.put("graceDays", 0);
        expected(admin.put(DUES + "/scales/" + year, body(next)), HttpStatus.OK);

        expected(editMember(admin, id, removal(true)), HttpStatus.OK);

        var after = line(admin, year, id);
        assertThat(after.get("remainingDue").asLong())
                .isEqualTo(before.get("remainingDue").asLong());
        assertThat(after.get("status").asString())
                .isEqualTo(before.get("status").asString());
        assertThat(after.get("months").get(11).get("due").asLong()).isEqualTo(80);
        assertThat(auditActions()).contains("member.exemption.cancelled");
    }

    @Test
    void memberWhoJoinedDuringTheYearOwesFromTheJoiningMonth() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), 50);
        var fields = memberFields("Arrivé en février", nextPhone());
        fields.put(
                "joinedOn",
                new FiscalYear(pastYear()).firstDay().plusMonths(5).plusDays(14).toString());
        var id = id(json(expected(admin.post(MEMBERS, body(fields)), HttpStatus.CREATED)));
        var line = line(admin, pastYear(), id);
        assertThat(state(line, 4)).isEqualTo("NOT_OWED");
        assertThat(state(line, 5)).isEqualTo("DUE");
        assertThat(line.get("remainingDue").asLong()).isEqualTo(350);
    }

    @Test
    void memberWithoutCategoryIsNeverLate() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), 50);
        var fields = memberFields("Sans catégorie", nextPhone());
        fields.put("category", null);
        var id = id(json(expected(admin.post(MEMBERS, body(fields)), HttpStatus.CREATED)));
        var overview = overview(admin, pastYear());
        assertThat(lineOf(overview, id).get("status").asString()).isEqualTo("UNKNOWN_AMOUNT");
        assertThat(overview.get("missingCategory").asLong()).isEqualTo(1);
        assertThat(overview.get("counts").get("late").asLong()).isZero();
    }

    @Test
    void categoryChangeOnlyTouchesTheMonthsToCome() {
        var admin = openSession("ADMIN").browser();
        var amounts = Map.of("ACTIVE_MEMBER", 50, "STUDENT", 20);
        scale(admin, pastYear(), amounts);
        scale(admin, currentYear(), amounts);
        var account = account(admin, "Caisse catégorie", "CASH", 0);
        var id = member(admin, "Change de catégorie");
        expected(pay(admin, id, pastYear(), payment(account, 50)), HttpStatus.CREATED);

        expected(editMember(admin, id, Map.of("category", "STUDENT")), HttpStatus.OK);

        assertThat(line(admin, pastYear(), id).get("remainingDue").asLong()).isEqualTo(550);
        assertThat(line(admin, currentYear(), id)
                        .get("months")
                        .get(11)
                        .get("due")
                        .asLong())
                .isEqualTo(20);
    }

    @Test
    void categoryChangeKeepsPastYearsWithoutAnyPayment() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), Map.of("ACTIVE_MEMBER", 50, "STUDENT", 20));
        var id = member(admin, "Jamais payé");
        expected(editMember(admin, id, Map.of("category", "STUDENT")), HttpStatus.OK);
        assertThat(line(admin, pastYear(), id).get("remainingDue").asLong()).isEqualTo(600);
    }
}
