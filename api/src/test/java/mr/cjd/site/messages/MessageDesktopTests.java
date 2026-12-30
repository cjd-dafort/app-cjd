package mr.cjd.site.messages;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** Vues PC des messages (SPEC 034) : liste, actions groupées, suppression annulable, exports. */
class MessageDesktopTests extends MessageIntegrationTest {

    private static final Instant T = Instant.parse("2026-10-01T10:00:00Z");

    @Autowired
    mr.cjd.site.messages.domain.MessageService service;

    private static String ids(UUID... ids) {
        var quoted = new ArrayList<String>();
        for (var id : ids) {
            quoted.add("\"" + id + "\"");
        }
        return "{\"ids\":[" + String.join(",", quoted) + "]}";
    }

    private static List<String> names(JsonNode list) {
        var names = new ArrayList<String>();
        list.get("items").forEach(item -> names.add(item.get("name").asString()));
        return names;
    }

    private String status(UUID id) {
        return jdbc.queryForObject("select status from message where id = ?", String.class, id);
    }

    @Test
    @DisplayName("US1.2 à US1.4 — onglet « À traiter », filtres, tri et recherche par profil")
    void filtersSortsAndSearches() {
        insert("Zeina", "READ", T);
        insert("Ahmed", "NEW", T.plusSeconds(60));
        var editor = openSession("EDITOR").browser();

        var toHandle = json(editor.get("/api/admin/messages?status=TO_HANDLE"));
        assertThat(names(toHandle)).containsExactly("Zeina");
        assertThat(toHandle.get("counts").get("toHandle").asInt()).isEqualTo(1);
        assertThat(names(json(editor.get("/api/admin/messages?sort=NAME")))).containsExactly("Ahmed", "Zeina");
        assertThat(names(json(editor.get("/api/admin/messages?q=donateur")))).containsExactly("Ahmed", "Zeina");
        assertThat(names(json(editor.get("/api/admin/messages?profile=COMPANY"))))
                .isEmpty();
        assertThat(names(json(editor.get("/api/admin/messages?language=AR")))).isEmpty();
        assertThat(json(editor.get("/api/admin/messages/ids?status=UNREAD")).size())
                .isEqualTo(1);
    }

    @Test
    @DisplayName("US3.1 — « Marquer traités » puis annulation : chacun retrouve son statut")
    void bulkStatusCanBeUndone() {
        var unread = insert("Ahmed", "NEW", T);
        var read = insert("Zeina", "READ", T);
        var editor = openSession("EDITOR").browser();

        var response = editor.put(
                "/api/admin/messages/status",
                "{\"items\":[{\"id\":\"" + unread + "\",\"status\":\"HANDLED\"},{\"id\":\"" + read
                        + "\",\"status\":\"HANDLED\"},{\"id\":\"" + UUID.randomUUID()
                        + "\",\"status\":\"HANDLED\"}]}");
        expected(response, HttpStatus.OK);
        assertThat(json(response).get("changed").size()).isEqualTo(2);

        var undo = json(response).get("changed").toString().replace("\"previous\"", "\"status\"");
        expected(editor.put("/api/admin/messages/status", "{\"items\":" + undo + "}"), HttpStatus.OK);
        assertThat(status(unread)).isEqualTo("NEW");
        assertThat(status(read)).isEqualTo("READ");
    }

    @Test
    @DisplayName("FR-006 — un message supprimé disparaît partout, se restaure, puis est effacé")
    void deletionCanBeUndoneThenIsErased() {
        var id = insert("Ahmed", "NEW", T);
        var admin = openSession("ADMIN").browser();

        expected(admin.post("/api/admin/messages/deletions", ids(id)), HttpStatus.OK);
        assertThat(json(admin.get("/api/admin/messages"))
                        .get("counts")
                        .get("all")
                        .asInt())
                .isZero();
        expected(admin.get("/api/admin/messages/" + id), HttpStatus.NOT_FOUND);
        expected(admin.post("/api/admin/messages/export.xlsx", ids(id)), HttpStatus.UNPROCESSABLE_CONTENT);

        expected(admin.post("/api/admin/messages/restorations", ids(id)), HttpStatus.OK);
        expected(admin.get("/api/admin/messages/" + id), HttpStatus.OK);

        expected(admin.call("DELETE", "/api/admin/messages/" + id, ""), HttpStatus.NO_CONTENT);
        assertThat(service.erase()).isZero();
        jdbc.update("update message set deleted_at = now() - interval '2 hours' where id = ?", id);
        assertThat(service.erase()).isOne();
        expected(admin.post("/api/admin/messages/restorations", ids(id)), HttpStatus.NOT_FOUND);
    }

    @Test
    @DisplayName("US4 — exports Excel et PDF, journal sans contenu")
    void exportsWorkbookAndPdf() {
        var id = insert("Ahmed", "NEW", T);
        var admin = openSession("ADMIN").browser();

        expected(admin.post("/api/admin/messages/export.xlsx", ids(id)), HttpStatus.OK);
        expected(admin.post("/api/admin/messages/export.pdf", ids(id)), HttpStatus.OK);
        assertThat(jdbc.queryForList("select detail from audit_log where action = 'messages.exported'", String.class))
                .containsExactlyInAnyOrder("Excel · 1 ligne", "PDF · 1 ligne");
    }

    @Test
    @DisplayName("US2.6, US3.3, US4.2 — éditeur refusé sur suppression et export ; anonyme refusé")
    void adminOnlyRoutes() {
        var id = insert("Ahmed", "NEW", T);
        var editor = openSession("EDITOR").browser();
        var anonymous = browser();
        for (var path : List.of("deletions", "restorations", "export.xlsx", "export.pdf")) {
            expected(editor.post("/api/admin/messages/" + path, ids(id)), HttpStatus.FORBIDDEN);
            expected(anonymous.post("/api/admin/messages/" + path, ids(id)), HttpStatus.UNAUTHORIZED);
        }
        expected(anonymous.put("/api/admin/messages/status", "{\"items\":[]}"), HttpStatus.UNAUTHORIZED);
        expected(anonymous.get("/api/admin/messages/ids"), HttpStatus.UNAUTHORIZED);
    }
}
