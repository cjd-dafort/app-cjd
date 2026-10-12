package mr.cjd.site.messages;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import mr.cjd.site.messages.domain.MessageCopyService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** US3 : copie e-mail (contenu, liens, Reply-To), échec sans perte du message, trois relances, copie non tentée. */
class MessageCopyTests extends MessageIntegrationTest {

    @Autowired
    private MessageCopyService copies;

    private String content(String recipient) {
        return mailpit.content(mailpit.wait(recipient, 1).get(0));
    }

    @Test
    void copyArrivesWithMessageAndLinkToTheBackoffice() {
        recipient(RECIPIENT);

        expected(browser().post("/api/public/messages", validSubmission()), HttpStatus.CREATED);

        var id = jdbc.queryForObject("select id from message", UUID.class);
        var mail = content(RECIPIENT);
        assertThat(mail).contains("Mariem S.").contains("Parent ou élève").contains("mariem@exemple.test");
        assertThat(mail).contains(LONG_TEXT).contains("arabe").contains("http://admin.test/admin/messages/" + id);
        assertThat(mail).contains("\"ReplyTo\":[{\"Name\":\"\",\"Address\":\"mariem@exemple.test\"}]");
        assertThat(mail).doesNotContain("wa.me");
        awaitCopyStatus("SENT");
    }

    @Test
    void phoneContactGetsAPrefilledWhatsAppLinkInTheMessageLanguage() {
        recipient(RECIPIENT);
        var body = submission("Oumar D.", "22 33 44 55", "FUTURE_VOLUNTEER", LONG_TEXT, "FR");

        expected(browser().post("/api/public/messages", body), HttpStatus.CREATED);

        var mail = content(RECIPIENT);
        assertThat(mail).contains("https://wa.me/22222334455?text=Bonjour%20Oumar%20D.");
        assertThat(mail).doesNotContain("\"ReplyTo\":[{");
    }

    @Test
    void htmlInTheMessageIsEscapedInTheCopy() {
        recipient(RECIPIENT);
        var body = submission("Mariem", "mariem@exemple.test", "DONOR", "Voir <script>alert(1)</script> merci", "FR");

        expected(browser().post("/api/public/messages", body), HttpStatus.CREATED);

        var mail = content(RECIPIENT);
        // Mailpit renvoie du JSON : « & » y devient \u0026 et « < » \u003c. La partie HTML doit être échappée.
        var html = mail.substring(mail.indexOf("\"HTML\""));
        assertThat(html).contains("\\u0026lt;script\\u0026gt;").doesNotContain("\\u003cscript\\u003e");
    }

    @Test
    void withoutRecipientTheMessageIsStoredAndNoCopyIsAttempted() {
        expected(browser().post("/api/public/messages", validSubmission()), HttpStatus.CREATED);

        assertThat(count()).isEqualTo(1);
        assertThat(jdbc.queryForObject("select copy_status from message", String.class))
                .isEqualTo("SKIPPED");
        mailpit.verifyNone(RECIPIENT);
    }

    @Test
    void dueCopiesAreRetriedByTheScheduledTask() {
        recipient(RECIPIENT);
        expected(browser().post("/api/public/messages", validSubmission()), HttpStatus.CREATED);
        awaitCopyStatus("SENT");
        mailpit.deleteAll();
        jdbc.update("update message set copy_status = 'PENDING', copy_attempts = 1,"
                + " copy_next_attempt_at = now() - interval '1 minute'");

        copies.attemptDue();

        mailpit.wait(RECIPIENT, 1);
        assertThat(jdbc.queryForObject("select copy_status from message", String.class))
                .isEqualTo("SENT");
    }

    private void awaitCopyStatus(String expected) {
        var limit = System.nanoTime() + 10_000_000_000L;
        String status;
        do {
            status = jdbc.queryForObject("select copy_status from message", String.class);
            if (expected.equals(status)) {
                return;
            }
            try {
                Thread.sleep(100);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        } while (System.nanoTime() < limit);
        assertThat(status).isEqualTo(expected);
    }
}
