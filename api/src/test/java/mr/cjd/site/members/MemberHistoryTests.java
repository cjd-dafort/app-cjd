package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 014, US5 (T038) : paiements par exercice avec lien vers la caisse. */
class MemberHistoryTests extends MembersIntegrationTest {

    @Test
    void historyGroupsPaymentsByYear() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        scale(admin, currentYear() - 1, 250);
        currentScale(admin, 250);
        var account = account(treasurer, "Caisse historique", "CASH", 0);
        var id = member(treasurer, "Lalla");
        expected(pay(treasurer, id, currentYear() - 1, payment(account, 400)), HttpStatus.CREATED);
        expected(pay(treasurer, id, currentYear(), payment(account, 500)), HttpStatus.CREATED);
        var history =
                json(expected(treasurer.get(MEMBERS + "/" + id), HttpStatus.OK)).get("history");
        assertThat(history.size()).isEqualTo(2);
        assertThat(history.get(0).get("fiscalYear").asInt()).isEqualTo(currentYear());
        var payment = history.get(0).get("payments").get(0);
        assertThat(payment.get("cashTransactionId").isNull()).isFalse();
        assertThat(payment.get("cancelled").asBoolean()).isFalse();
        // SPEC 022 : mois couverts et numéro du reçu, retrouvés depuis la fiche (FR-009).
        assertThat(payment.get("months").size()).isEqualTo(2);
        assertThat(payment.get("months").get(1).get("amount").asLong()).isEqualTo(250);
        assertThat(payment.get("receiptNumber").asString()).startsWith("CJD-" + currentYear() + "-");
        assertThat(payment.get("unallocated").asLong()).isZero();
    }
}
