package mr.cjd.site.messages;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.UUID;
import mr.cjd.site.auth.AuthIntegrationTest;
import mr.cjd.site.auth.TestHttpClient;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Base des tests de la messagerie (SPEC 009) : vrai PostgreSQL, vrai SMTP (Mailpit), raccourcis de saisie. */
public abstract class MessageIntegrationTest extends AuthIntegrationTest {

    protected static final JsonMapper JSON = JsonMapper.builder().build();
    protected static final String RECIPIENT = "copie@exemple.test";
    protected static final String LONG_TEXT = "Bonjour, les cours de vacances sont-ils ouverts aux élèves de 5AF ?";

    protected static JsonNode json(TestHttpClient.Reply response) {
        return JSON.readTree(response.body());
    }

    protected static void expected(TestHttpClient.Reply response, HttpStatus status) {
        assertThat(response.status()).as(response.body()).isEqualTo(status.value());
    }

    /** Renseigne l'adresse de réception des copies (paramètre SPEC 002). */
    protected void recipient(String address) {
        jdbc.update("update setting set value = ? where key = 'messages_recipient_email'", address);
    }

    protected static String submission(String name, String contact, String profile, String text, String language) {
        var body = new LinkedHashMap<String, String>();
        body.put("name", name);
        body.put("contact", contact);
        body.put("profile", profile);
        body.put("text", text);
        body.put("language", language);
        return JSON.writeValueAsString(body);
    }

    protected static String validSubmission() {
        return submission("Mariem S.", "mariem@exemple.test", "PARENT_OR_STUDENT", LONG_TEXT, "AR");
    }

    protected int count() {
        return jdbc.queryForObject("select count(*) from message", Integer.class);
    }

    /** Insère un message directement en base (hors formulaire), copie e-mail déjà envoyée. */
    protected UUID insert(String name, String status, Instant receivedAt) {
        var id = UUID.randomUUID();
        var handled = "HANDLED".equals(status) ? java.sql.Timestamp.from(receivedAt) : null;
        jdbc.update(
                "insert into message (id, name, contact, contact_type, profile, text, language, status, received_at,"
                        + " handled_at, copy_status, copy_attempts, search_text)"
                        + " values (?, ?, '+22212345678', 'PHONE', 'DONOR', ?, 'FR', ?, ?, ?, 'SENT', 1, ?)",
                id,
                name,
                "Message de " + name + " pour le club.",
                status,
                java.sql.Timestamp.from(receivedAt),
                handled,
                mr.cjd.site.messages.domain.MessageValidation.searchText(
                        name, "Message de " + name + " pour le club."));
        return id;
    }
}
