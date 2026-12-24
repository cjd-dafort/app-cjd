package mr.cjd.site.messages;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US2 et US4 : liste, ouverture (Lu), statut, note, filtres, recherche, effectifs, compteur. */
class MessageAdminTests extends MessageIntegrationTest {

    private static final Instant NOW = Instant.now();

    private TestHttpClient editor() {
        return openSession("EDITOR").browser();
    }

    @Test
    void newMessageIsFirstInTheListAndMarkedNew() {
        var older = insert("Aïcha K.", "READ", NOW.minusSeconds(3600));
        expected(browser().post("/api/public/messages", validSubmission()), HttpStatus.CREATED);

        var body = json(editor().get("/api/admin/messages"));

        assertThat(body.get("items").get(0).get("name").asString()).isEqualTo("Mariem S.");
        assertThat(body.get("items").get(0).get("status").asString()).isEqualTo("NEW");
        assertThat(body.get("items").get(1).get("id").asString()).isEqualTo(older.toString());
        assertThat(body.get("counts").get("all").asInt()).isEqualTo(2);
        assertThat(body.get("counts").get("unread").asInt()).isEqualTo(1);
    }

    @Test
    void openingAMessageMakesItReadAndLowersTheUnreadCounter() {
        var id = insert("Mariem S.", "NEW", NOW);
        var editor = editor();
        assertThat(json(editor.get("/api/admin/counters")).get("unreadMessages").asInt())
                .isEqualTo(1);

        var detail = json(editor.get("/api/admin/messages/" + id));

        assertThat(detail.get("status").asString()).isEqualTo("READ");
        assertThat(detail.get("name").asString()).isEqualTo("Mariem S.");
        assertThat(detail.get("text").asString()).contains("Mariem S.");
        assertThat(detail.get("language").asString()).isEqualTo("FR");
        assertThat(detail.get("contactType").asString()).isEqualTo("PHONE");
        assertThat(json(editor.get("/api/admin/counters")).get("unreadMessages").asInt())
                .isZero();
        // Une seconde ouverture ne change rien.
        assertThat(json(editor.get("/api/admin/messages/" + id)).get("status").asString())
                .isEqualTo("READ");
    }

    @Test
    void markHandledThenUndoGoesBackToReadAndKeepsAuthor() {
        var id = insert("Mariem S.", "READ", NOW);
        var session = openSession("EDITOR");

        var handled = json(session.browser().patch("/api/admin/messages/" + id, "{\"handled\":true}"));

        assertThat(handled.get("status").asString()).isEqualTo("HANDLED");
        assertThat(handled.get("handledBy").asString()).isEqualTo("Membre de test");
        assertThat(handled.get("handledAt").isNull()).isFalse();
        // idempotent : l'auteur et l'heure ne bougent pas
        var firstAt = handled.get("handledAt").asString();
        var other = openSession("ADMIN").browser();
        var again = json(other.patch("/api/admin/messages/" + id, "{\"handled\":true}"));
        assertThat(again.get("handledAt").asString()).isEqualTo(firstAt);

        var undone = json(other.patch("/api/admin/messages/" + id, "{\"handled\":false}"));
        assertThat(undone.get("status").asString()).isEqualTo("READ");
        assertThat(undone.get("handledAt").isNull()).isTrue();
        assertThat(undone.get("handledBy").isNull()).isTrue();
        assertThat(journal("message.handled"))
                .as("une date, rien sur l'expéditeur ni le contenu")
                .singleElement()
                .asString()
                .matches("Message reçu le \\d{1,2} \\S+ \\d{4} à \\d{2}:\\d{2}");
    }

    @Test
    void internalNoteIsSavedWithItsLastAuthorAndCanBeCleared() {
        var id = insert("Mariem S.", "READ", NOW);
        var browser = editor();

        var saved = json(browser.patch(
                "/api/admin/messages/" + id, "{\"note\":\"Rappelée le 30/09.\\nInscription transmise.\"}"));

        assertThat(saved.get("note").asString()).isEqualTo("Rappelée le 30/09.\nInscription transmise.");
        assertThat(saved.get("noteUpdatedBy").asString()).isEqualTo("Membre de test");
        // un autre champ sans « note » ne touche pas la note
        var untouched = json(browser.patch("/api/admin/messages/" + id, "{\"handled\":true}"));
        assertThat(untouched.get("note").asString()).startsWith("Rappelée");
        // « note: null » l'efface
        var cleared = json(browser.patch("/api/admin/messages/" + id, "{\"note\":null}"));
        assertThat(cleared.get("note").isNull()).isTrue();
    }

    @Test
    void invalidNoteIsRefused() {
        var id = insert("Mariem S.", "READ", NOW);

        var response = editor().patch("/api/admin/messages/" + id, "{\"note\":\"" + "x".repeat(2001) + "\"}");

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
    }

    @Test
    void notePersistedByTheLastWriterWins() {
        var id = insert("Mariem S.", "READ", NOW);
        var first = editor();
        var second = editor();

        first.patch("/api/admin/messages/" + id, "{\"note\":\"première\"}");
        var last = json(second.patch("/api/admin/messages/" + id, "{\"note\":\"seconde\"}"));

        assertThat(last.get("note").asString()).isEqualTo("seconde");
    }

    @Test
    void filtersSearchAndCountsWork() {
        insert("Mariem S.", "NEW", NOW.minusSeconds(10));
        insert("Oumar D.", "NEW", NOW.minusSeconds(20));
        insert("Aïcha K.", "READ", NOW.minusSeconds(30));
        insert("Entreprise Étoile", "HANDLED", NOW.minusSeconds(40));
        var editor = editor();

        var unread = json(editor.get("/api/admin/messages?status=UNREAD"));
        assertThat(unread.get("items")).hasSize(2);
        assertThat(unread.get("total").asInt()).isEqualTo(2);
        assertThat(unread.get("counts").get("all").asInt()).isEqualTo(4);
        assertThat(unread.get("counts").get("handled").asInt()).isEqualTo(1);

        var handled = json(editor.get("/api/admin/messages?status=HANDLED"));
        assertThat(handled.get("items")).hasSize(1);
        assertThat(handled.get("items").get(0).get("name").asString()).isEqualTo("Entreprise Étoile");

        // recherche sans accents ni casse, dans le nom et dans le texte
        assertThat(json(editor.get("/api/admin/messages?q=aicha")).get("items")).hasSize(1);
        assertThat(json(editor.get("/api/admin/messages?q=ETOILE")).get("items"))
                .hasSize(1);
        assertThat(json(editor.get("/api/admin/messages?q=pour%20le%20club")).get("items"))
                .hasSize(4);
        var searched = json(editor.get("/api/admin/messages?q=oumar&status=UNREAD"));
        assertThat(searched.get("items")).hasSize(1);
        assertThat(searched.get("counts").get("all").asInt()).isEqualTo(1);
        // les jokers LIKE saisis sont littéraux
        assertThat(json(editor.get("/api/admin/messages?q=%25")).get("items")).isEmpty();
    }

    @Test
    void listIsPaginated() {
        for (int i = 0; i < 5; i++) {
            insert("Membre " + i, "READ", NOW.minusSeconds(i * 10L));
        }
        var editor = editor();

        var page = json(editor.get("/api/admin/messages?page=1&size=2"));

        assertThat(page.get("items")).hasSize(2);
        assertThat(page.get("items").get(0).get("name").asString()).isEqualTo("Membre 2");
        assertThat(page.get("total").asInt()).isEqualTo(5);
        assertThat(page.get("page").asInt()).isEqualTo(1);
    }

    @Test
    void listReportsTheRecipientAndCopyProblems() {
        insert("Mariem S.", "READ", NOW);
        var editor = editor();

        var without = json(editor.get("/api/admin/messages"));
        assertThat(without.get("recipientConfigured").asBoolean()).isFalse();
        assertThat(without.get("recipient").isNull()).isTrue();

        recipient(RECIPIENT);
        jdbc.update("update message set copy_status = 'FAILED', copy_attempts = 4");
        var with = json(editor.get("/api/admin/messages"));
        assertThat(with.get("recipientConfigured").asBoolean()).isTrue();
        assertThat(with.get("recipient").asString()).isEqualTo(RECIPIENT);
        assertThat(with.get("copyFailures").asInt()).isEqualTo(1);
    }

    @Test
    void unknownMessageIsNotFound() {
        expected(editor().get("/api/admin/messages/" + UUID.randomUUID()), HttpStatus.NOT_FOUND);
    }

    @Test
    void statusChangesAreLoggedWithoutTheMessageContent() {
        var id = insert("Mariem S.", "READ", NOW);
        var admin = openSession("ADMIN").browser();

        admin.patch("/api/admin/messages/" + id, "{\"handled\":true,\"note\":\"Secret de la note\"}");

        var labels = jdbc.queryForList(
                "select action || ' ' || coalesce(label, '') from audit_log where content_type = 'MESSAGE'",
                String.class);
        assertThat(labels).anyMatch(l -> l.startsWith("message.handled"));
        assertThat(labels).anyMatch(l -> l.startsWith("message.note"));
        assertThat(String.join(" ", labels)).doesNotContain("Secret de la note").doesNotContain("Mariem");
    }
}
