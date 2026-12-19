package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/**
 * SPEC 022, R-02 et FR-006 : avant un changement de barème, les mois dus ou payés sont figés ; les parts d'un paiement
 * écrit par l'API N-1 sont écrites ; les mois à venir sans paiement suivent le nouveau montant.
 */
class DueFreezerTests extends MembersIntegrationTest {

    private long paymentParts(String paymentId) {
        return jdbc.queryForObject(
                "select coalesce(sum(amount), 0) from due_payment_month where payment_id = ?::uuid",
                Long.class,
                paymentId);
    }

    @Test
    void scaleChangeKeepsTheMonthsAlreadyDue() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), 50);
        var account = account(admin, "Caisse gel", "CASH", 0);
        var id = member(admin, "Aminetou");
        var recorded = json(expected(pay(admin, id, pastYear(), payment(account, 120)), HttpStatus.CREATED));

        // Le paiement est réparti dès l'encaissement : 50 + 50 + 20, mois figés à 50.
        var paymentId = recorded.get(0).get("id").asString();
        assertThat(paymentParts(paymentId)).isEqualTo(120);
        assertThat(jdbc.queryForObject(
                        "select count(*) from due_payment_month where payment_id = ?::uuid", Long.class, paymentId))
                .isEqualTo(3L);

        scale(admin, pastYear(), 80);

        var line = lineOf(overview(admin, pastYear()), id);
        assertThat(line.get("months").get(0).get("due").asLong()).isEqualTo(50);
        assertThat(line.get("months").get(2).get("due").asLong()).isEqualTo(50);
        // Les douze mois de l'exercice passé sont échus : tous figés à 50 avant le changement.
        assertThat(line.get("months").get(11).get("due").asLong()).isEqualTo(50);
        assertThat(line.get("remainingDue").asLong()).isEqualTo(480);
    }

    @Test
    void futureMonthsFollowTheNewAmount() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 50);
        var id = member(admin, "Mohamed");

        currentScale(admin, 80);

        var months = lineOf(overview(admin, currentYear()), id).get("months");
        assertThat(months.get(11).get("due").asLong()).isEqualTo(80);
    }

    @Test
    void paymentWithoutPartsFromTheOldApiGetsItsPartsBeforeAChange() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), 50);
        var account = account(admin, "Caisse N-1", "CASH", 0);
        var id = member(admin, "Fatimetou");
        var recorded = json(expected(pay(admin, id, pastYear(), payment(account, 120)), HttpStatus.CREATED));
        var paymentId = recorded.get(0).get("id").asString();
        // État laissé par l'API N-1 : le paiement existe, sans parts ni mois figés.
        jdbc.update("delete from due_payment_month where payment_id = ?::uuid", paymentId);
        jdbc.update("delete from due_month");
        var before = lineOf(overview(admin, pastYear()), id);
        assertThat(before.get("status").asString()).isEqualTo("PARTIAL");
        assertThat(before.get("remainingDue").asLong()).isEqualTo(480);

        scale(admin, pastYear(), 80);

        assertThat(paymentParts(paymentId)).isEqualTo(120);
        var after = lineOf(overview(admin, pastYear()), id);
        assertThat(after.get("remainingDue").asLong()).isEqualTo(480);
        assertThat(after.get("months").get(1).get("state").asString()).isEqualTo("PAID");
    }

    @Test
    void cancelledAdvanceMonthIsThawedAndFollowsTheNewAmount() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 100);
        var account = account(admin, "Caisse avance", "CASH", 0);
        var id = member(admin, "Sidi");
        var recorded = json(expected(pay(admin, id, currentYear(), payment(account, 1200)), HttpStatus.CREATED));
        assertThat(jdbc.queryForObject(
                        "select count(*) from due_month where due_id in (select id from due where member_id = ?::uuid)",
                        Long.class,
                        id.toString()))
                .isEqualTo(12L);
        expected(
                admin.post(
                        DUES + "/payments/" + recorded.get(0).get("id").asString() + "/cancel",
                        body(Map.of("reason", "Erreur de saisie"))),
                HttpStatus.NO_CONTENT);

        currentScale(admin, 200);

        var months = lineOf(overview(admin, currentYear()), id).get("months");
        assertThat(months.get(11).get("due").asLong()).isEqualTo(200);
        assertThat(months.get(11).get("state").asString()).isEqualTo("UPCOMING");
    }

    @Test
    void firstEntryOfTheScaleFreezesNothing() {
        var admin = openSession("ADMIN").browser();
        var id = member(admin, "Mariem");

        scale(admin, pastYear(), 70);

        assertThat(jdbc.queryForObject("select count(*) from due_month", Long.class))
                .isZero();
        assertThat(lineOf(overview(admin, pastYear()), id)
                        .get("months")
                        .get(0)
                        .get("due")
                        .asLong())
                .isEqualTo(70);
    }
}
