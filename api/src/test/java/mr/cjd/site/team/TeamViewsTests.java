package mr.cjd.site.team;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 033 : années au bureau, fonction facultative, passage groupé, ordre des publics, exports. */
class TeamViewsTests extends TeamIntegrationTest {

    private static final String STATUS = "/api/admin/board-members/status";
    private static final String ORDER = "/api/admin/audiences/order";

    private static Map<String, Object> item(UUID id, int version) {
        return Map.of("id", id.toString(), "version", version);
    }

    private static Map<String, Object> edit(int version, String name, String termYears) {
        var fields = new LinkedHashMap<String, Object>(member(name, "Trésorier", null));
        fields.put("version", version);
        if (termYears != null) {
            fields.put("termYears", termYears);
        }
        return fields;
    }

    private String termYears(TestHttpClient browser, UUID id) {
        var node = json(browser.get("/api/admin/board-members/" + id)).get("termYears");
        return node.isNull() ? null : node.asString();
    }

    @Test
    @DisplayName("Seul le nom est obligatoire")
    void nameAloneIsEnough() {
        var editor = openSession("EDITOR").browser();

        addMember(editor, "Awa", null, null);

        var team = json(browser().get("/api/public/team?lang=fr"));
        assertThat(team.get(0).get("name").asString()).isEqualTo("Awa");
        assertThat(team.get(0).get("role").isNull()).isTrue();
    }

    @Test
    void memberCreatedAsFormerIsNeverPublished() {
        var editor = openSession("EDITOR").browser();

        var created = editor.post(
                "/api/admin/board-members", body(Map.of("name", "Ancien Dès La Saisie", "status", "FORMER")));

        assertThat(created.status()).isEqualTo(201);
        assertThat(json(created).get("status").asString()).isEqualTo("FORMER");
        assertThat(browser().get("/api/public/team?lang=fr").body()).doesNotContain("Ancien Dès La Saisie");
    }

    @Test
    void termYearsAreKeptWhenAbsentAndClearedWhenEmpty() {
        var editor = openSession("EDITOR").browser();
        var id = addMember(editor, "Awa", "Trésorier", null);
        var path = "/api/admin/board-members/" + id;

        expected(editor.put(path, body(edit(0, "Awa", " 2023-2025 "))), HttpStatus.OK);
        assertThat(termYears(editor, id)).isEqualTo("2023-2025");

        expected(editor.put(path, body(edit(1, "Awa B.", null))), HttpStatus.OK);
        assertThat(termYears(editor, id)).isEqualTo("2023-2025");

        expected(editor.put(path, body(edit(2, "Awa B.", ""))), HttpStatus.OK);
        assertThat(termYears(editor, id)).isNull();

        expected(editor.put(path, body(edit(3, "Awa B.", "x".repeat(21)))), HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(browser().get("/api/public/team?lang=fr").body()).doesNotContain("termYears");
    }

    @Test
    void membersBecomeFormerTogetherThenComeBackInTheirPlace() {
        var editor = openSession("EDITOR").browser();
        var a = addMember(editor, "A", "R", null);
        var b = addMember(editor, "B", "R", null);
        var c = addMember(editor, "C", "R", null);

        expected(
                editor.put(STATUS, body(Map.of("status", "FORMER", "items", List.of(item(a, 0), item(b, 0))))),
                HttpStatus.NO_CONTENT);
        assertThat(publicNames("/api/public/team?lang=fr")).containsExactly("C");

        var back = Map.of(
                "status", "ACTIVE",
                "items", List.of(item(a, 1), item(b, 1)),
                "order", List.of(a.toString(), b.toString(), c.toString()));
        expected(editor.put(STATUS, body(back)), HttpStatus.NO_CONTENT);
        assertThat(publicNames("/api/public/team?lang=fr")).containsExactly("A", "B", "C");
    }

    @Test
    void oneStaleMemberRefusesTheWholeBatch() {
        var editor = openSession("EDITOR").browser();
        var a = addMember(editor, "A", "R", null);
        var b = addMember(editor, "B", "R", null);

        expected(
                editor.put(STATUS, body(Map.of("status", "FORMER", "items", List.of(item(a, 0), item(b, 7))))),
                HttpStatus.CONFLICT);

        assertThat(publicNames("/api/public/team?lang=fr")).containsExactly("A", "B");
    }

    @Test
    void adminReordersTheFourAudiences() {
        var admin = openSession("ADMIN").browser();
        var keys = List.of("COMPANY", "PUBLIC", "NGO", "INSTITUTION");

        expected(admin.put(ORDER, body(Map.of("keys", keys))), HttpStatus.NO_CONTENT);

        var site = json(browser().get("/api/public/audiences?lang=fr"));
        assertThat(site.get(0).get("key").asString()).isEqualTo("COMPANY");
        expected(
                admin.put(ORDER, body(Map.of("keys", List.of("COMPANY", "PUBLIC")))), HttpStatus.UNPROCESSABLE_CONTENT);
        expected(openSession("EDITOR").browser().put(ORDER, body(Map.of("keys", keys))), HttpStatus.FORBIDDEN);
    }

    @Test
    void listsAreExportedAndLogged() {
        var editor = openSession("EDITOR").browser();
        var id = addMember(editor, "Awa", "Trésorier", null);
        var partner = addPartner(editor, "AJDD", null);

        for (var format : List.of("xlsx", "pdf")) {
            expected(
                    editor.post("/api/admin/board-members/export." + format, body(Map.of("ids", List.of(id)))),
                    HttpStatus.OK);
            expected(
                    editor.post("/api/admin/partners/export." + format, body(Map.of("ids", List.of(partner)))),
                    HttpStatus.OK);
            expected(
                    editor.post("/api/admin/audiences/export." + format, body(Map.of("keys", List.of("NGO")))),
                    HttpStatus.OK);
        }
        assertThat(journal("board.exported")).hasSize(2);
        assertThat(journal("partners.exported")).hasSize(2);
        assertThat(journal("audiences.exported")).hasSize(2);
        expected(
                editor.post("/api/admin/partners/export.pdf", body(Map.of("ids", List.of()))),
                HttpStatus.UNPROCESSABLE_CONTENT);
    }

    @Test
    void newRoutesNeedASessionAndARole() {
        var routes = new String[][] {
            {"PUT", STATUS},
            {"PUT", ORDER},
            {"POST", "/api/admin/board-members/export.pdf"},
            {"POST", "/api/admin/partners/export.xlsx"},
            {"POST", "/api/admin/audiences/export.pdf"},
        };
        var treasurer = openSession("TREASURER").browser();
        for (var route : routes) {
            assertThat(browser().call(route[0], route[1], "{}").status())
                    .as(route[1])
                    .isIn(401, 403);
            assertThat(treasurer.call(route[0], route[1], "{}").status())
                    .as(route[1])
                    .isEqualTo(403);
        }
    }
}
