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

    /** SPEC 011.1, FR-002 et FR-006 : numéro du membre, jamais son nom ; champs de la fiche cités sans valeur. */
    @Test
    void journalNamesMembersByNumberAndHidesPersonalValues() {
        var admin = openSession("ADMIN").browser();
        var id = member(admin, "Nom Confidentiel");
        jdbc.update("update member set member_number = 9 where id = ?", id);

        expected(editMember(admin, id, Map.of("category", "BOARD")), HttpStatus.OK);
        assertThat(journal("member.updated"))
                .as("la catégorie a déjà sa propre activité")
                .isEmpty();
        expected(editMember(admin, id, Map.of("name", "Autre Nom", "notes", "Note Confidentielle")), HttpStatus.OK);

        assertThat(journal("member.created")).containsExactly("un membre");
        assertThat(journal("member.category.updated")).containsExactly("CJD-0009 | : Membre actif → Bureau");
        assertThat(journal("member.updated")).containsExactly("CJD-0009 | nom modifié ; notes modifié");
    }

    /** FR-002 : une valeur enregistrée à l'identique n'est jamais citée. */
    @Test
    void unchangedCustomAmountIsNotCited() {
        var admin = openSession("ADMIN").browser();
        var path = DUES + "/" + member(admin, "Nom Confidentiel") + "/" + pastYear() + "/exception";
        expected(admin.put(path, body(Map.of("amount", 200, "reason", "Motif Confidentiel"))), HttpStatus.NO_CONTENT);
        expected(admin.put(path, body(Map.of("amount", 200, "reason", "Autre Confidentiel"))), HttpStatus.NO_CONTENT);

        assertThat(journal("due.exception.set").getFirst())
                .endsWith("cotisation mensuelle : barème → 200 MRU ; motif modifié");
        assertThat(journal("due.exception.set").getLast()).endsWith("| motif modifié");
    }

    @Test
    void journalShowsScaleAndPaymentAmounts() {
        var admin = openSession("ADMIN").browser();
        var year = pastYear();
        var label = year + "-" + (year + 1);
        scale(admin, year, 500);
        scale(admin, year, Map.of("ACTIVE_MEMBER", 600, "STUDENT", 500, "BOARD", 500, "SUPPORTER", 500));
        var account = account(admin, "Caisse", "CASH", 0);
        var id = member(admin, "Nom Confidentiel");
        jdbc.update("update member set member_number = 12 where id = ?", id);
        expected(pay(admin, id, year, payment(account, 600, 600, List.of(0))), HttpStatus.CREATED);

        assertThat(journal("due.scale.updated").getLast())
                .endsWith(label + " | Membre actif : 500 MRU → 600 MRU")
                .startsWith("Exercice ");
        assertThat(journal("due.payment.recorded")).singleElement().asString().startsWith("CJD-0012 · 600 MRU · reçu ");
    }
}
