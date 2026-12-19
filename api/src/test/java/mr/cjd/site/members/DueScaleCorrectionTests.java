package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** SPEC 022, US3-6, US3-7 et SC-005 : « Corriger une erreur » et son aperçu. */
class DueScaleCorrectionTests extends MembersIntegrationTest {

    private static String path(int year) {
        return DUES + "/scales/" + year + "/correction";
    }

    private Map<String, Object> correction(
            TestHttpClient admin, int year, String category, long amount, String reason) {
        var fields = new LinkedHashMap<String, Object>();
        fields.put("category", category);
        fields.put("amount", amount);
        fields.put("reason", reason);
        fields.put("version", scaleVersion(admin, year));
        return fields;
    }

    private JsonNode preview(TestHttpClient admin, int year, String category, long amount) {
        return json(expected(admin.get(path(year) + "?category=" + category + "&amount=" + amount), HttpStatus.OK));
    }

    private void correct(TestHttpClient admin, int year, String category, long amount) {
        expected(
                admin.post(path(year), body(correction(admin, year, category, amount, "Un zéro de trop"))),
                HttpStatus.OK);
    }

    private static long monthDue(JsonNode line, int month) {
        return line.get("months").get(month).get("due").asLong();
    }

    @Test
    void correctsDueMonthsWithoutPaymentAndKeepsPaidOnes() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), Map.of("ACTIVE_MEMBER", 5000, "STUDENT", 200));
        var account = account(admin, "Caisse correction", "CASH", 0);
        var payer = member(admin, "Payeur");
        var other = member(admin, "Sans paiement");
        var student = member(admin, "Autre catégorie", "STUDENT");
        // Un mois payé et un mois partiel à l'ancien montant.
        expected(pay(admin, payer, pastYear(), payment(account, 6000)), HttpStatus.CREATED);

        var preview = preview(admin, pastYear(), "ACTIVE_MEMBER", 500);
        assertThat(preview.get("members").asInt()).isEqualTo(2);
        assertThat(preview.get("months").asInt()).isEqualTo(22);
        assertThat(preview.get("keptMonths").asInt()).isEqualTo(2);
        assertThat(preview.get("version").asInt()).isEqualTo(scaleVersion(admin, pastYear()));

        correct(admin, pastYear(), "ACTIVE_MEMBER", 500);

        var overview = overview(admin, pastYear());
        var line = lineOf(overview, payer);
        assertThat(monthDue(line, 0)).isEqualTo(5000);
        assertThat(line.get("months").get(0).get("state").asString()).isEqualTo("PAID");
        assertThat(monthDue(line, 1)).isEqualTo(5000);
        assertThat(line.get("months").get(1).get("state").asString()).isEqualTo("PARTIAL");
        assertThat(line.get("paid").asLong()).isEqualTo(6000);
        assertThat(monthDue(line, 2)).isEqualTo(500);
        assertThat(lineOf(overview, other).get("remainingDue").asLong()).isEqualTo(6000);
        assertThat(lineOf(overview, student).get("remainingDue").asLong()).isEqualTo(2400);
        assertThat(auditActions()).contains("due.scale.corrected");
        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where action = 'due.scale.corrected'"
                                + " and label like '%Un zéro de trop%'",
                        Long.class))
                .isEqualTo(1L);
    }

    @Test
    void correctsMonthsFrozenByAnEarlierChange() {
        var admin = openSession("ADMIN").browser();
        var id = member(admin, "Figé");
        scale(admin, pastYear(), Map.of("ACTIVE_MEMBER", 5000));
        // Le changement ordinaire fige les douze mois échus à 5 000.
        scale(admin, pastYear(), Map.of("ACTIVE_MEMBER", 500));
        assertThat(monthDue(lineOf(overview(admin, pastYear()), id), 3)).isEqualTo(5000);

        assertThat(preview(admin, pastYear(), "ACTIVE_MEMBER", 500)
                        .get("months")
                        .asInt())
                .isEqualTo(12);
        correct(admin, pastYear(), "ACTIVE_MEMBER", 500);

        assertThat(lineOf(overview(admin, pastYear()), id).get("remainingDue").asLong())
                .isEqualTo(6000);
    }

    @Test
    void customAmountsAndExemptionsAreLeftAlone() {
        var admin = openSession("ADMIN").browser();
        var custom = member(admin, "Mensualité particulière");
        var exempt = member(admin, "Exempté");
        for (var id : new UUID[] {custom, exempt}) {
            expected(
                    admin.put(
                            DUES + "/" + id + "/" + pastYear() + "/exception",
                            body(Map.of("amount", 100, "reason", "Décision du bureau"))),
                    HttpStatus.NO_CONTENT);
        }
        // Mensualité à 0 laissée par la SPEC 014 : lue comme une exemption.
        jdbc.update("update due set custom_amount = 0 where member_id = ?::uuid", exempt.toString());
        scale(admin, pastYear(), Map.of("ACTIVE_MEMBER", 5000));

        assertThat(preview(admin, pastYear(), "ACTIVE_MEMBER", 500)
                        .get("members")
                        .asInt())
                .isZero();
        correct(admin, pastYear(), "ACTIVE_MEMBER", 500);

        var overview = overview(admin, pastYear());
        assertThat(lineOf(overview, custom).get("remainingDue").asLong()).isEqualTo(1200);
        assertThat(lineOf(overview, exempt).get("status").asString()).isEqualTo("EXEMPT");
    }

    @Test
    void monthsOfACancelledPaymentAreCorrected() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), Map.of("ACTIVE_MEMBER", 5000));
        var account = account(admin, "Caisse annulation", "CASH", 0);
        var id = member(admin, "Annulé");
        var recorded = json(expected(pay(admin, id, pastYear(), payment(account, 5000)), HttpStatus.CREATED));
        expected(
                admin.post(
                        DUES + "/payments/" + recorded.get(0).get("id").asString() + "/cancel",
                        body(Map.of("reason", "Erreur"))),
                HttpStatus.NO_CONTENT);

        assertThat(preview(admin, pastYear(), "ACTIVE_MEMBER", 500)
                        .get("months")
                        .asInt())
                .isEqualTo(12);
        correct(admin, pastYear(), "ACTIVE_MEMBER", 500);

        assertThat(lineOf(overview(admin, pastYear()), id).get("remainingDue").asLong())
                .isEqualTo(6000);
    }

    @Test
    void invalidCorrectionsAreRefused() {
        var admin = openSession("ADMIN").browser();
        var year = pastYear();
        scale(admin, year, Map.of("ACTIVE_MEMBER", 5000));
        var valid = correction(admin, year, "ACTIVE_MEMBER", 500, "Erreur");
        for (var reason : new String[] {null, "  ", "x".repeat(501)}) {
            var fields = new LinkedHashMap<>(valid);
            fields.put("reason", reason);
            expected(admin.post(path(year), body(fields)), HttpStatus.BAD_REQUEST);
        }
        expected(
                admin.post(path(year), body(correction(admin, year, "ACTIVE_MEMBER", 0, "x"))), HttpStatus.BAD_REQUEST);
        // Montant jamais fixé : ce n'est pas une correction.
        expected(admin.post(path(year), body(correction(admin, year, "BOARD", 500, "x"))), HttpStatus.CONFLICT);
        expected(admin.get(path(year) + "?category=BOARD&amount=500"), HttpStatus.CONFLICT);
        // Le barème a changé entre l'aperçu et la confirmation.
        scale(admin, year, Map.of("ACTIVE_MEMBER", 4000));
        expected(admin.post(path(year), body(valid)), HttpStatus.CONFLICT);
        assertThat(auditActions()).doesNotContain("due.scale.corrected");
    }

    @Test
    void treasurerReadsTheScaleButCannotCorrectIt() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), Map.of("ACTIVE_MEMBER", 500));
        var treasurer = openSession("TREASURER").browser();
        var read = json(expected(treasurer.get(DUES + "/scales/" + pastYear()), HttpStatus.OK));
        assertThat(read.get("amounts").get("ACTIVE_MEMBER").asLong()).isEqualTo(500);
        expected(treasurer.get(path(pastYear()) + "?category=ACTIVE_MEMBER&amount=5"), HttpStatus.FORBIDDEN);
        expected(treasurer.post(path(pastYear()), "{}"), HttpStatus.FORBIDDEN);
        expected(treasurer.put(DUES + "/scales/" + pastYear(), "{}"), HttpStatus.FORBIDDEN);
    }
}
