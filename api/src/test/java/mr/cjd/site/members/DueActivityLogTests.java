package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;

/** SPEC 022, FR-011 (T045) : une entrée par action, sans donnée personnelle dans les journaux. */
class DueActivityLogTests extends MembersIntegrationTest {

    private long entries(String action) {
        return jdbc.queryForObject("select count(*) from audit_log where action = ?", Long.class, action);
    }

    @Test
    void everyActionIsLoggedOnceWithoutPersonalData() {
        var appender = new ListAppender<ILoggingEvent>();
        appender.start();
        var root = (Logger) LoggerFactory.getLogger(org.slf4j.Logger.ROOT_LOGGER_NAME);
        root.addAppender(appender);
        try {
            var admin = openSession("ADMIN").browser();
            scale(admin, pastYear(), 500);
            var account = account(admin, "Caisse journal", "CASH", 0);
            var id = id(json(expected(
                    admin.post(MEMBERS, body(memberFields("Nom Confidentiel", "46 01 02 03"))), HttpStatus.CREATED)));
            expected(editMember(admin, id, Map.of("category", "STUDENT")), HttpStatus.OK);
            expected(editMember(admin, id, Map.of("preferredLanguage", "AR")), HttpStatus.OK);
            var recorded = json(expected(
                    pay(
                            admin,
                            id,
                            pastYear(),
                            with(payment(account, 500, 500, List.of(0)), "note", "Note Confidentielle")),
                    HttpStatus.CREATED));
            expected(
                    admin.post(
                            DUES + "/payments/" + recorded.get("id").asString() + "/cancel",
                            body(Map.of("reason", "Erreur"))),
                    HttpStatus.NO_CONTENT);
            expected(editMember(admin, id, Map.of("exemption", Map.of("reason", "Motif Confidentiel"))), HttpStatus.OK);
            var removal = new java.util.HashMap<String, Object>();
            removal.put("exemption", null);
            expected(editMember(admin, id, removal), HttpStatus.OK);

            for (var action : List.of(
                    "due.scale.updated",
                    "member.category.updated",
                    "member.language.updated",
                    "due.payment.recorded",
                    "due.payment.cancelled",
                    "member.exemption.set")) {
                assertThat(entries(action)).as(action).isEqualTo(1);
            }
            assertThat(jdbc.queryForObject(
                            "select count(*) from audit_log where action like 'member.exemption.%'", Long.class))
                    .isEqualTo(2);

            var audit = String.join(
                    "\n", jdbc.queryForList("select label from audit_log where action like 'due.%'", String.class));
            var logs = appender.list.stream()
                    .map(ILoggingEvent::getFormattedMessage)
                    .collect(Collectors.joining("\n"));
            assertThat(audit).doesNotContain("Confidentiel", "46010203");
            assertThat(logs).doesNotContain("Confidentiel", "46010203");
        } finally {
            root.detachAppender(appender);
        }
    }
}
