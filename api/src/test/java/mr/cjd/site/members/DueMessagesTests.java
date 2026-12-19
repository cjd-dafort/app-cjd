package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** SPEC 022, US2-8 et US5 (T032, T041) : message du reçu et relance, dans la langue du membre, sans envoi. */
class DueMessagesTests extends MembersIntegrationTest {

    private UUID account;

    private TestHttpClient ready() {
        var admin = openSession("ADMIN").browser();
        scale(admin, pastYear(), 500);
        account = account(admin, "Espèces", "CASH", 0);
        return admin;
    }

    private String receiptPath(JsonNode recorded) {
        return DUES + "/payments/" + recorded.get("id").asString() + "/message";
    }

    private static String reminderPath(UUID member) {
        return DUES + "/" + member + "/" + pastYear() + "/reminder";
    }

    private JsonNode read(TestHttpClient browser, String path) {
        return json(expected(browser.get(path), HttpStatus.OK));
    }

    private static String plain(JsonNode message) {
        return message.get("text").asString().replace('\u00A0', ' ');
    }

    @Test
    void receiptMessageFollowsTheMemberLanguage() {
        var admin = ready();
        var id = member(admin, "Mariem");
        var recorded = json(expected(
                pay(admin, id, pastYear(), payment(account, 1000, 1000, List.of(3, 4))), HttpStatus.CREATED));
        var number = recorded.get("receiptNumber").asString();

        var french = read(admin, receiptPath(recorded));
        assertThat(plain(french))
                .contains("Bonjour Mariem", "1 000 MRU", number)
                .contains("décembre " + pastYear() + " et janvier " + (pastYear() + 1));
        var url = french.get("whatsappUrl").asString();
        assertThat(url).startsWith("https://wa.me/222").doesNotContain("+");
        assertThat(URLDecoder.decode(url.substring(url.indexOf("text=") + 5), StandardCharsets.UTF_8))
                .isEqualTo(french.get("text").asString());

        expected(editMember(admin, id, Map.of("preferredLanguage", "AR")), HttpStatus.OK);
        assertThat(plain(read(admin, receiptPath(recorded)))).contains("مرحبا", "ديسمبر", "يناير", "1 000 MRU", number);
        // Un nom en lettres latines reste isolé du texte arabe.
        assertThat(plain(read(admin, receiptPath(recorded)))).contains("\u2068Mariem\u2069");
        // La langue demandée l'emporte sur celle du membre.
        assertThat(plain(read(admin, receiptPath(recorded) + "?language=FR"))).contains("Bonjour");
        expected(admin.get(receiptPath(recorded) + "?language=EN"), HttpStatus.BAD_REQUEST);
    }

    @Test
    void cancelledPaymentHasNoMessage() {
        var admin = ready();
        var recorded = json(
                expected(pay(admin, member(admin, "Annulé"), pastYear(), payment(account, 500)), HttpStatus.CREATED));
        expected(
                admin.post(
                        DUES + "/payments/" + recorded.get("id").asString() + "/cancel",
                        body(Map.of("reason", "Erreur"))),
                HttpStatus.NO_CONTENT);
        expected(admin.get(receiptPath(recorded)), HttpStatus.CONFLICT);
    }

    @Test
    void reminderListsTheDueMonthsAndTheAmount() {
        var admin = ready();
        var id = member(admin, "Moussa");
        // Tout est payé sauf septembre et octobre.
        expected(
                pay(admin, id, pastYear(), payment(account, 5000, 5000, List.of(2, 3, 4, 5, 6, 7, 8, 9, 10, 11))),
                HttpStatus.CREATED);
        assertThat(plain(read(admin, reminderPath(id))))
                .contains("Bonjour Moussa", "septembre et octobre " + pastYear(), "1 000 MRU");

        expected(editMember(admin, id, Map.of("preferredLanguage", "AR")), HttpStatus.OK);
        assertThat(plain(read(admin, reminderPath(id)))).contains("سبتمبر", "أكتوبر", "1 000 MRU");

        // Reste d'un mois partiel.
        expected(pay(admin, id, pastYear(), payment(account, 800, 1000, List.of(0, 1))), HttpStatus.CREATED);
        assertThat(plain(read(admin, reminderPath(id) + "?language=FR")))
                .contains("200 MRU", "versement pour octobre " + pastYear())
                .doesNotContain("septembre");
    }

    @Test
    void noReminderWhenNothingIsDue() {
        var admin = ready();
        var paid = member(admin, "Soldé");
        expected(pay(admin, paid, pastYear(), payment(account, 6000)), HttpStatus.CREATED);
        var unknown = member(admin, "Montant inconnu");
        jdbc.update("update member set category = null where id = ?::uuid", unknown.toString());
        var former = member(admin, "Ancien");
        jdbc.update(
                "update member set status = 'FORMER', left_at = ? where id = ?::uuid",
                LocalDate.now(),
                former.toString());
        for (var id : List.of(paid, unknown, former)) {
            var problem = json(expected(admin.get(reminderPath(id)), HttpStatus.CONFLICT));
            assertThat(problem.get("code").asString()).isEqualTo("NOTHING_DUE");
        }
        expected(admin.get(reminderPath(UUID.randomUUID())), HttpStatus.NOT_FOUND);
    }

    @Test
    void aMemberWithoutPhoneHasNoWhatsappLink() {
        var admin = ready();
        // Seul un membre anonymisé n'a plus de téléphone : son reçu n'a pas de lien.
        var id = member(admin, "Sans téléphone");
        var recorded = json(expected(pay(admin, id, pastYear(), payment(account, 500)), HttpStatus.CREATED));
        expected(admin.post(MEMBERS + "/" + id + "/anonymize", "{}"), HttpStatus.OK);
        var message = read(admin, receiptPath(recorded));
        assertThat(message.get("whatsappUrl").isNull()).isTrue();
        assertThat(message.get("text").asString()).doesNotContain("Sans téléphone");
    }
}
