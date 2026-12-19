package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;

/** SPEC 014, FR-007 (T042) : anonymisation, export, aucune donnée de membre publique ni journalisée. */
class MemberPrivacyTests extends MembersIntegrationTest {

    @Test
    void adminAnonymizesAMemberAndCashbookStaysIntact() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        var account = account(admin, "Caisse vie privée", "CASH", 0);
        var id = member(admin, "Hawa Mint Ahmed");
        expected(pay(admin, id, currentYear(), payment(account, 500)), HttpStatus.CREATED);
        var anonymized = json(expected(admin.post(MEMBERS + "/" + id + "/anonymize", "{}"), HttpStatus.OK));
        assertThat(anonymized.get("name").asString()).isEqualTo("Membre anonymisé");
        assertThat(anonymized.get("phone").isNull()).isTrue();
        assertThat(anonymized.get("email").isNull()).isTrue();
        assertThat(anonymized.get("anonymized").asBoolean()).isTrue();
        assertThat(anonymized.get("history").size()).isEqualTo(1);
        assertThat(dueIncomes()).isEqualTo(500);
        assertThat(balance(admin, account)).isEqualTo(500);
        var cashLabels = jdbc.queryForList("select label from cash_transaction", String.class);
        assertThat(String.join(" ", cashLabels)).doesNotContain("Hawa");
        expected(admin.post(MEMBERS + "/" + id + "/anonymize", "{}"), HttpStatus.CONFLICT);
    }

    @Test
    void anonymizationErasesTheExemptionReasonAndThePaymentNotes() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        var account = account(admin, "Caisse notes", "CASH", 0);
        var id = member(admin, "Notes à effacer");
        expected(
                pay(admin, id, currentYear(), with(payment(account, 500), "note", "Versé par son frère Ahmed")),
                HttpStatus.CREATED);
        assertThat(jdbc.queryForObject("select note from due_payment", String.class))
                .isEqualTo("Versé par son frère Ahmed");
        exempt(admin, id);
        var anonymized = json(expected(admin.post(MEMBERS + "/" + id + "/anonymize", "{}"), HttpStatus.OK));
        assertThat(anonymized.get("exemption").get("reason").asString()).isEqualTo("Motif effacé");
        assertThat(jdbc.queryForObject("select count(*) from due_payment where note is not null", Long.class))
                .isZero();
    }

    @Test
    void exportIsLogged() {
        var treasurer = openSession("TREASURER").browser();
        var id = member(treasurer, "Export");
        var data = json(expected(treasurer.get(MEMBERS + "/" + id + "/export"), HttpStatus.OK));
        assertThat(data.get("name").asString()).isEqualTo("Export");
        assertThat(auditActions()).contains("member.exported");
    }

    @Test
    void noMemberDataInPublicApiNorApplicationLogs() {
        var appender = new ListAppender<ILoggingEvent>();
        appender.start();
        var root = (Logger) LoggerFactory.getLogger(org.slf4j.Logger.ROOT_LOGGER_NAME);
        root.addAppender(appender);
        try {
            var treasurer = openSession("TREASURER").browser();
            currentScale(openSession("ADMIN").browser(), 100);
            var account = account(treasurer, "Caisse journaux", "CASH", 0);
            var created = json(expected(
                    treasurer.post(MEMBERS, body(memberFields("Nom Secret Témoin", "44 55 66 77"))),
                    HttpStatus.CREATED));
            var id = id(created);
            expected(pay(treasurer, id, currentYear(), payment(account, 100)), HttpStatus.CREATED);
            for (var path : List.of("/api/public/home", "/api/public/settings", "/api/public/actions")) {
                var body = browser().get(path).body();
                assertThat(body).as(path).doesNotContain("Nom Secret Témoin").doesNotContain("44556677");
            }
            var logs = appender.list.stream()
                    .map(ILoggingEvent::getFormattedMessage)
                    .toList();
            assertThat(String.join("\n", logs))
                    .doesNotContain("Nom Secret Témoin")
                    .doesNotContain("44556677");
        } finally {
            root.detachAppender(appender);
        }
    }

    @Test
    void anonymizationErasesTheReasonOfACustomAmount() {
        var admin = openSession("ADMIN").browser();
        currentScale(admin, 500);
        var account = account(admin, "Caisse motif", "CASH", 0);
        var id = member(admin, "Mensualité réduite");
        var exception = DUES + "/" + id + "/" + currentYear() + "/exception";
        expected(
                admin.put(exception, body(Map.of("amount", 100, "reason", "Situation privée"))), HttpStatus.NO_CONTENT);
        expected(pay(admin, id, currentYear(), payment(account, 100)), HttpStatus.CREATED);
        expected(admin.post(MEMBERS + "/" + id + "/anonymize", "{}"), HttpStatus.OK);

        assertThat(dueLine(admin, id, currentYear()).get("customReason").asString())
                .isEqualTo("Motif effacé");
        assertThat(jdbc.queryForObject("select count(*) from due where custom_reason like '%privée%'", Long.class))
                .isZero();
        expected(admin.put(exception, body(Map.of("amount", 200, "reason", "Encore"))), HttpStatus.CONFLICT);
        expected(admin.call("DELETE", exception, ""), HttpStatus.CONFLICT);
    }

    @Test
    void aCustomAmountHasACeiling() {
        var admin = openSession("ADMIN").browser();
        var id = member(admin, "Plafond");
        var exception = DUES + "/" + id + "/" + currentYear() + "/exception";
        for (var amount : java.util.List.of(
                new java.math.BigDecimal("2147483648"), new java.math.BigDecimal("99999999999999999999"))) {
            expected(admin.put(exception, body(Map.of("amount", amount, "reason", "Essai"))), HttpStatus.BAD_REQUEST);
        }
    }
}
