package mr.cjd.site.messages;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** Forme des réponses de contracts/messages-api.yaml. */
class MessageContractTests extends MessageIntegrationTest {

    private static List<String> fields(JsonNode node) {
        var names = new ArrayList<String>();
        node.propertyNames().forEach(names::add);
        return names;
    }

    @Test
    void publicReceivedShape() {
        var body = json(browser().post("/api/public/messages", validSubmission()));

        assertThat(fields(body)).containsExactly("received");
    }

    @Test
    void invalidSubmissionIsAProblemWithFieldErrors() {
        var response = browser().post("/api/public/messages", submission("", "", "", "", ""));

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(response.header("Content-Type")).contains("application/problem+json");
        assertThat(fields(json(response).get("errors").get(0))).containsExactly("field", "message");
    }

    @Test
    void listAndDetailShapes() {
        insert("Mariem S.", "NEW", Instant.now());
        var editor = openSession("EDITOR").browser();

        var list = json(editor.get("/api/admin/messages"));
        assertThat(fields(list))
                .containsExactlyInAnyOrder(
                        "items", "page", "size", "total", "counts", "recipientConfigured", "recipient", "copyFailures");
        assertThat(fields(list.get("counts"))).containsExactly("all", "unread", "toHandle", "handled");
        assertThat(fields(list.get("items").get(0)))
                .containsExactlyInAnyOrder("id", "name", "profile", "status", "receivedAt", "preview");

        var id = list.get("items").get(0).get("id").asString();
        assertThat(fields(json(editor.get("/api/admin/messages/" + id))))
                .containsExactlyInAnyOrder(
                        "id",
                        "name",
                        "contact",
                        "contactType",
                        "profile",
                        "text",
                        "language",
                        "status",
                        "receivedAt",
                        "handledBy",
                        "handledAt",
                        "note",
                        "noteUpdatedBy",
                        "noteUpdatedAt",
                        "copyStatus");
    }

    @Test
    void countersShape() {
        insert("Mariem S.", "NEW", Instant.now());

        var body = json(openSession("ADMIN").browser().get("/api/admin/counters"));

        // SPEC 026 : l'administrateur reçoit aussi les dépenses à valider.
        assertThat(fields(body)).containsExactly("unreadMessages", "pendingExpenses");
        assertThat(body.get("unreadMessages").asInt()).isEqualTo(1);
    }
}
