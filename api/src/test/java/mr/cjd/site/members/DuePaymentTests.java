package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.cashbook.api.FiscalYear;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** SPEC 022, US2 (T025) : mois choisis, recette en caisse, parts exactes, refus, annulation, invariant SC-003. */
class DuePaymentTests extends MembersIntegrationTest {

    private static String state(JsonNode line, int month) {
        return line.get("months").get(month).get("state").asString();
    }

    private void refused(TestHttpClient.Reply reply, HttpStatus status, String code) {
        assertThat(json(expected(reply, status)).get("code").asString()).isEqualTo(code);
    }

    /** SC-003 : parts actives + parts non imputées = recettes « Cotisations » non annulées. */
    private void assertAllocatedEqualsIncomes() {
        var gap = jdbc.queryForObject("""
                select coalesce(sum(p.amount), 0) - coalesce(sum(
                           (select sum(m.amount) from due_payment_month m where m.payment_id = p.id)), 0)
                from due_payment p join cash_transaction t on t.id = p.cash_transaction_id
                where t.status <> 'CANCELLED'""", Long.class);
        assertThat(gap).isZero();
        var paid = jdbc.queryForObject("""
                select coalesce(sum(p.amount), 0)
                from due_payment p join cash_transaction t on t.id = p.cash_transaction_id
                where t.status <> 'CANCELLED'""", Long.class);
        assertThat(paid).isEqualTo(dueIncomes());
    }

    @Test
    void chosenMonthsAreSettledWithOneIncomeAndOneReceipt() {
        var admin = openSession("ADMIN").browser();
        var treasurer = openSession("TREASURER").browser();
        scale(admin, pastYear(), 500);
        var account = account(treasurer, "Espèces du local", "CASH", 1000);
        var id = member(treasurer, "Aminetou");

        // Novembre et décembre, sans septembre ni octobre (US2, test indépendant).
        var recorded = json(expected(
                pay(
                        treasurer,
                        id,
                        pastYear(),
                        with(payment(account, 1000, 1000, List.of(3, 2)), "note", "  remis au local ")),
                HttpStatus.CREATED));

        assertThat(recorded.get("accountName").asString()).isEqualTo("Espèces du local");
        assertThat(recorded.get("amount").asLong()).isEqualTo(1000);
        assertThat(recorded.get("months").size()).isEqualTo(2);
        assertThat(recorded.get("months").get(0).get("month").asInt()).isEqualTo(2);
        assertThat(recorded.get("months").get(0).get("amount").asLong()).isEqualTo(500);
        assertThat(recorded.get("receiptNumber").asString()).matches("CJD-" + currentYear() + "-\\d{4}");
        var line = recorded.get("line");
        assertThat(state(line, 0)).isEqualTo("DUE");
        assertThat(state(line, 2)).isEqualTo("PAID");
        assertThat(state(line, 3)).isEqualTo("PAID");
        assertThat(line.get("status").asString()).isEqualTo("LATE");
        assertThat(jdbc.queryForObject(
                        "select category_id::text from cash_transaction where id = ?::uuid",
                        String.class,
                        recorded.get("cashTransactionId").asString()))
                .isEqualTo(DUE.toString());
        assertThat(balance(treasurer, account)).isEqualTo(2000);
        assertThat(jdbc.queryForObject("select note from due_payment", String.class))
                .isEqualTo("remis au local");
        assertThat(auditActions()).contains("due.payment.recorded", "cash.transaction.created");
        assertAllocatedEqualsIncomes();
    }

    @Test
    void aSmallerAmountCoversTheOldestChosenMonthsFirst() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), 500);
        var account = account(admin, "Caisse partiel", "CASH", 0);
        var id = member(admin, "Mohamed");

        var recorded = json(expected(
                pay(admin, id, pastYear(), payment(account, 700, 1500, List.of(0, 1, 2))), HttpStatus.CREATED));

        var line = recorded.get("line");
        assertThat(state(line, 0)).isEqualTo("PAID");
        assertThat(state(line, 1)).isEqualTo("PARTIAL");
        assertThat(line.get("months").get(1).get("remaining").asLong()).isEqualTo(300);
        assertThat(state(line, 2)).isEqualTo("DUE");
        // Le mois que le montant n'atteint pas n'est pas couvert par ce paiement.
        assertThat(recorded.get("months").size()).isEqualTo(2);
        assertThat(line.get("status").asString()).isEqualTo("PARTIAL");

        // Le reste du mois partiel se solde ensuite.
        expected(pay(admin, id, pastYear(), payment(account, 300, 300, List.of(1))), HttpStatus.CREATED);
        assertThat(state(dueLine(admin, id, pastYear()), 1)).isEqualTo("PAID");
        assertAllocatedEqualsIncomes();
    }

    @Test
    void everyMonthToComeCanBePaidInAdvanceAndKeepsItsAmount() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 100);
        var account = account(admin, "Caisse avance", "CASH", 0);
        var id = member(admin, "Avance");
        expected(
                pay(
                        admin,
                        id,
                        currentYear(),
                        payment(account, 1200, 1200, List.of(0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11))),
                HttpStatus.CREATED);

        currentScale(admin, 300);

        var line = dueLine(admin, id, currentYear());
        assertThat(line.get("status").asString()).isEqualTo("UP_TO_DATE");
        assertThat(line.get("paidThrough").asInt()).isEqualTo(11);
        assertThat(line.get("months").get(11).get("due").asLong()).isEqualTo(100);
        assertThat(line.get("remaining").asLong()).isZero();
    }

    @Test
    void anAmountAboveTheDueIsRefusedAndNothingIsRecorded() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), 500);
        var account = account(admin, "Caisse dépassement", "CASH", 0);
        var id = member(admin, "Zeinebou");
        var reply = pay(admin, id, pastYear(), payment(account, 1001, 1000, List.of(0, 1)));
        refused(reply, HttpStatus.BAD_REQUEST, "ABOVE_DUE");
        assertThat(json(reply).get("errors").get(0).get("field").asString()).isEqualTo("amount");
        assertThat(dueIncomes()).isZero();
        assertThat(jdbc.queryForObject("select count(*) from due_receipt", Long.class))
                .isZero();
    }

    @Test
    void aMonthAlreadyPaidOrAStaleDueReturnsTheFreshLine() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), 500);
        var account = account(admin, "Caisse périmée", "CASH", 0);
        var id = member(admin, "Écran périmé");
        expected(pay(admin, id, pastYear(), payment(account, 500, 500, List.of(0))), HttpStatus.CREATED);

        var paid = pay(admin, id, pastYear(), payment(account, 500, 500, List.of(0)));
        refused(paid, HttpStatus.CONFLICT, "DUES_CHANGED");
        assertThat(state(json(paid).get("line"), 0)).isEqualTo("PAID");
        refused(
                pay(admin, id, pastYear(), payment(account, 400, 400, List.of(1))),
                HttpStatus.CONFLICT,
                "DUES_CHANGED");
        assertThat(dueIncomes()).isEqualTo(500);
    }

    @Test
    void membersWhoCannotPayAreRefusedWithAReason() {
        var admin = openSession("ADMIN").browser();
        scale(admin, currentYear(), Map.of("ACTIVE_MEMBER", 500));
        var account = account(admin, "Caisse refus", "CASH", 0);
        var payment = payment(account, 500, 500, List.of(11));

        var exempt = member(admin, "Exempté");
        exempt(admin, exempt);
        refused(pay(admin, exempt, currentYear(), payment), HttpStatus.CONFLICT, "EXEMPT");

        var unknown = member(admin, "Sans montant", "STUDENT");
        refused(pay(admin, unknown, currentYear(), payment), HttpStatus.CONFLICT, "AMOUNT_UNKNOWN");

        var gone = member(admin, "Parti");
        expected(admin.post(MEMBERS + "/" + gone + "/anonymize", "{}"), HttpStatus.OK);
        refused(pay(admin, gone, currentYear(), payment), HttpStatus.CONFLICT, "ANONYMIZED");

        // Adhésion ce mois-ci : l'exercice précédent ne le concerne pas.
        scale(admin, pastYear(), 500);
        var fields = memberFields("Nouveau", nextPhone());
        fields.put("joinedOn", LocalDate.now().toString());
        var recent = id(json(expected(admin.post(MEMBERS, body(fields)), HttpStatus.CREATED)));
        refused(pay(admin, recent, pastYear(), payment), HttpStatus.CONFLICT, "NOT_OWED");
        assertThat(dueIncomes()).isZero();
    }

    @Test
    void aPastYearIsSettledWhileIncomeAndNumberFollowThePaymentDate() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), 500);
        var account = account(admin, "Caisse exercice passé", "CASH", 0);
        var id = member(admin, "Rattrapage");
        var recorded =
                json(expected(pay(admin, id, pastYear(), payment(account, 500, 500, List.of(0))), HttpStatus.CREATED));
        assertThat(recorded.get("receiptNumber").asString()).startsWith("CJD-" + currentYear() + "-");
        assertThat(state(dueLine(admin, id, pastYear()), 0)).isEqualTo("PAID");
        assertThat(jdbc.queryForObject("select transaction_date from cash_transaction", LocalDate.class))
                .isEqualTo(LocalDate.now());

        // Daté de l'exercice passé : la série de cet exercice.
        var lastYear = new FiscalYear(pastYear()).lastDay();
        var dated = json(expected(
                pay(admin, id, pastYear(), with(payment(account, 500, 500, List.of(1)), "paidOn", lastYear.toString())),
                HttpStatus.CREATED));
        assertThat(dated.get("receiptNumber").asString()).startsWith("CJD-" + pastYear() + "-");
    }

    @Test
    void adminCancelsAPaymentAndItsMonthsAreDueAgain() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), 50);
        var account = account(admin, "Caisse annulation", "CASH", 0);
        var id = member(admin, "Vatma");
        var recorded = json(expected(pay(admin, id, pastYear(), payment(account, 600)), HttpStatus.CREATED));
        var path = DUES + "/payments/" + recorded.get("id").asString() + "/cancel";
        expected(admin.post(path, body(Map.of())), HttpStatus.BAD_REQUEST);
        expected(admin.post(path, body(Map.of("reason", "Erreur de membre"))), HttpStatus.NO_CONTENT);
        var line = dueLine(admin, id, pastYear());
        assertThat(line.get("status").asString()).isEqualTo("LATE");
        assertThat(line.get("months").get(0).get("due").asLong()).isEqualTo(50);
        assertThat(balance(admin, account)).isZero();
        expected(admin.post(path, body(Map.of("reason", "encore"))), HttpStatus.CONFLICT);
        assertAllocatedEqualsIncomes();

        // Le numéro annulé n'est jamais réutilisé.
        var next = json(expected(pay(admin, id, pastYear(), payment(account, 50)), HttpStatus.CREATED));
        assertThat(next.get("receiptNumber").asString())
                .isNotEqualTo(recorded.get("receiptNumber").asString());
    }

    @Test
    void twoMembersPayingTheSameAmountTheSameDayAreNotBlocked() {
        var treasurer = openSession("TREASURER").browser();
        currentScale(openSession("ADMIN").browser(), 500);
        var account = account(treasurer, "Caisse doublon", "CASH", 0);
        expected(pay(treasurer, member(treasurer, "Un"), currentYear(), payment(account, 500)), HttpStatus.CREATED);
        expected(pay(treasurer, member(treasurer, "Deux"), currentYear(), payment(account, 500)), HttpStatus.CREATED);
        assertThat(dueIncomes()).isEqualTo(1000);
        assertThat(jdbc.queryForObject("select count(distinct number) from due_receipt", Long.class))
                .isEqualTo(2);
    }

    @Test
    void invalidPaymentsAreRefusedAndLeaveNoTrace() {
        var treasurer = openSession("TREASURER").browser();
        currentScale(openSession("ADMIN").browser(), 100);
        var account = account(treasurer, "Caisse invalide", "CASH", 0);
        var id = member(treasurer, "Yacoub");
        var valid = payment(account, 100, 100, List.of(0));
        // Ancienne page en cache : aucun mois envoyé.
        var old = treasurer.post(DUES + "/" + id + "/" + currentYear() + "/payments", body(payment(account, 100)));
        assertThat(json(expected(old, HttpStatus.BAD_REQUEST)).get("detail").asString())
                .contains("Rechargez la page");
        for (var wrong : List.of(
                with(valid, "months", List.of()),
                with(valid, "months", List.of(12)),
                with(valid, "expectedDue", null),
                with(valid, "amount", 0),
                with(valid, "amount", 10.5),
                with(valid, "accountId", UUID.randomUUID()),
                with(valid, "accountId", null),
                with(valid, "paidOn", "2999-01-01"),
                with(valid, "paidOn", null),
                with(valid, "paidOn", "1999-01-01"),
                with(valid, "note", "caractère \u0000 interdit"),
                with(valid, "note", "x".repeat(501)))) {
            expected(pay(treasurer, id, currentYear(), wrong), HttpStatus.BAD_REQUEST);
        }
        expected(pay(treasurer, UUID.randomUUID(), currentYear(), valid), HttpStatus.NOT_FOUND);
        expected(treasurer.get(DUES + "/" + UUID.randomUUID() + "/" + currentYear()), HttpStatus.NOT_FOUND);
        assertThat(jdbc.queryForObject("select count(*) from due_payment", Long.class))
                .isZero();
        assertThat(jdbc.queryForObject("select count(*) from due", Long.class)).isZero();
        assertThat(dueIncomes()).isZero();
    }
}
