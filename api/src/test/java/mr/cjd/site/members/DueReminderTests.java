package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** SPEC 014.3 : message de relance en français et en arabe, relance notée, données effacées avec le membre. */
class DueReminderTests extends MembersIntegrationTest {

    private UUID account;

    private TestHttpClient ready() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), 500);
        account = account(admin, "Espèces", "CASH", 0);
        return admin;
    }

    private static String path(UUID member) {
        return DUES + "/" + member + "/" + pastYear() + "/reminder";
    }

    private static TestHttpClient.Reply record(TestHttpClient browser, UUID member, String language) {
        return browser.post(path(member) + "s", body(Map.of("language", language)));
    }

    private JsonNode draft(TestHttpClient browser, UUID member) {
        return json(expected(browser.get(path(member)), HttpStatus.OK));
    }

    private static String text(JsonNode draft, String language) {
        return draft.get("texts").get(language).asString().replace('\u00A0', ' ');
    }

    /** Membre qui doit septembre et octobre de l'exercice précédent. */
    private UUID late(TestHttpClient admin, String name) {
        var id = member(admin, name);
        expected(
                pay(admin, id, pastYear(), payment(account, 5000, 5000, List.of(2, 3, 4, 5, 6, 7, 8, 9, 10, 11))),
                HttpStatus.CREATED);
        return id;
    }

    private void donationNumber(TestHttpClient admin, String key, String value) {
        expected(admin.put("/api/admin/settings", body(Map.of("values", Map.of(key, value)))), HttpStatus.OK);
    }

    private long reminders() {
        return jdbc.queryForObject("select count(*) from due_reminder", Long.class);
    }

    @Test
    void draftListsTheDueMonthsInBothLanguages() {
        var admin = ready();
        var id = late(admin, "Moussa");

        var draft = draft(admin, id);
        assertThat(draft.get("language").asString()).isEqualTo("FR");
        assertThat(draft.get("whatsappNumber").asString()).startsWith("222");
        assertThat(draft.get("lastRemindedAt").isNull()).isTrue();
        assertThat(text(draft, "FR"))
                .startsWith("Bonjour Moussa, c'est ")
                .contains("Ta cotisation de septembre et octobre " + pastYear() + " (1 000 MRU)")
                .contains("en espèces");
        assertThat(text(draft, "AR")).contains("\u2068Moussa\u2069", "سبتمبر", "أكتوبر", "1 000 MRU");

        expected(editMember(admin, id, Map.of("preferredLanguage", "AR")), HttpStatus.OK);
        assertThat(draft(admin, id).get("language").asString()).isEqualTo("AR");

        // Reste d'un mois partiel, avec l'élision devant « octobre ».
        expected(pay(admin, id, pastYear(), payment(account, 800, 1000, List.of(0, 1))), HttpStatus.CREATED);
        assertThat(text(draft(admin, id), "FR"))
                .contains("cotisation d'octobre " + pastYear(), "il reste 200 MRU")
                .contains("versement pour octobre " + pastYear())
                .doesNotContain("septembre");
    }

    @Test
    void onlyKnownPaymentNumbersAreQuoted() {
        var admin = ready();
        var id = late(admin, "Paiement");
        var without = draft(admin, id);
        assertThat(without.get("missingPaymentNumbers").toString()).contains("BANKILY", "MASRVI");
        assertThat(text(without, "FR")).doesNotContain("Bankily", "Masrvi", "[");
        assertThat(text(without, "AR")).doesNotContain("[");

        donationNumber(admin, "donation_bankily", "22334455");
        var one = draft(admin, id);
        assertThat(one.get("missingPaymentNumbers").toString()).isEqualTo("[\"MASRVI\"]");
        assertThat(text(one, "FR")).contains("par Bankily au 22 33 44 55").doesNotContain("Masrvi");
        assertThat(text(one, "AR")).contains("بنكيلي", "22 33 44 55").doesNotContain("مصرفي");

        donationNumber(admin, "donation_masrvi", "22334455");
        assertThat(text(draft(admin, id), "FR")).contains("par Bankily ou Masrvi au 22 33 44 55");
    }

    @Test
    void recordingNotesTheDateOnTheMemberAndInTheActivityLog() {
        var admin = ready();
        var id = late(admin, "Nom Secret Relance");
        var treasurer = openSession("TREASURER").browser();
        var recorded = json(expected(record(treasurer, id, "AR"), HttpStatus.CREATED));

        // PostgreSQL arrondit à la microseconde : la date suffit.
        var day = recorded.get("remindedAt").asString().substring(0, 10);
        assertThat(draft(treasurer, id).get("lastRemindedAt").asString()).startsWith(day);
        var reminder = memberDetail(treasurer, id).get("reminders").get(0);
        assertThat(reminder.get("language").asString()).isEqualTo("AR");
        assertThat(reminder.get("fiscalYear").asInt()).isEqualTo(pastYear());
        assertThat(reminder.get("remindedAt").asString()).startsWith(day);

        var log = jdbc.queryForList("select * from audit_log where action = 'due.reminder.recorded'");
        assertThat(log).hasSize(1);
        assertThat(log.toString()).doesNotContain("Secret", "wa.me", "Bonjour");
    }

    @Test
    void nothingIsRecordedWhenNothingIsDueOrTheLanguageIsMissing() {
        var admin = ready();
        var paid = member(admin, "Soldé");
        expected(pay(admin, paid, pastYear(), payment(account, 6000)), HttpStatus.CREATED);
        var unknown = member(admin, "Montant inconnu");
        jdbc.update("update member set category = null where id = ?::uuid", unknown.toString());
        var former = late(admin, "Ancien");
        jdbc.update(
                "update member set status = 'FORMER', left_at = ? where id = ?::uuid",
                LocalDate.now(),
                former.toString());
        for (var id : List.of(paid, unknown, former)) {
            for (var reply : List.of(admin.get(path(id)), record(admin, id, "FR"))) {
                assertThat(json(expected(reply, HttpStatus.CONFLICT))
                                .get("code")
                                .asString())
                        .isEqualTo("NOTHING_DUE");
            }
        }
        var late = late(admin, "En retard");
        expected(admin.post(path(late) + "s", "{}"), HttpStatus.BAD_REQUEST);
        expected(record(admin, late, "EN"), HttpStatus.BAD_REQUEST);
        expected(admin.get(path(UUID.randomUUID())), HttpStatus.NOT_FOUND);
        expected(record(admin, UUID.randomUUID(), "FR"), HttpStatus.NOT_FOUND);
        assertThat(reminders()).isZero();
    }

    @Test
    void aMemberWithoutPhoneCannotBeReminded() {
        var admin = ready();
        var id = member(admin, "Sans téléphone");
        expected(admin.post(MEMBERS + "/" + id + "/anonymize", "{}"), HttpStatus.OK);
        // La base n'admet pas de membre actif sans téléphone hors anonymisation : l'état est forcé pour le test.
        jdbc.update("update member set status = 'ACTIVE', left_at = null where id = ?::uuid", id.toString());
        assertThat(draft(admin, id).get("whatsappNumber").isNull()).isTrue();
        assertThat(json(expected(record(admin, id, "FR"), HttpStatus.CONFLICT))
                        .get("code")
                        .asString())
                .isEqualTo("NO_PHONE");
        assertThat(reminders()).isZero();
    }

    @Test
    void remindersAreErasedWithTheMember() {
        var admin = ready();
        var anonymized = late(admin, "À anonymiser");
        expected(record(admin, anonymized, "FR"), HttpStatus.CREATED);
        expected(admin.post(MEMBERS + "/" + anonymized + "/anonymize", "{}"), HttpStatus.OK);
        assertThat(reminders()).isZero();

        var deleted = member(admin, "À supprimer");
        expected(record(admin, deleted, "FR"), HttpStatus.CREATED);
        var export = json(expected(admin.get(MEMBERS + "/" + deleted + "/export"), HttpStatus.OK));
        assertThat(export.get("reminders").size()).isEqualTo(1);
        expected(admin.call("DELETE", MEMBERS + "/" + deleted, ""), HttpStatus.NO_CONTENT);
        assertThat(reminders()).isZero();
    }
}
