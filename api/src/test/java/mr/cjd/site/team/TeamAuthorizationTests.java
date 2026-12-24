package mr.cjd.site.team;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-001, SC-004, US4 : éditeurs et administrateurs gèrent ; seul l'administrateur supprime. */
class TeamAuthorizationTests extends TeamIntegrationTest {

    private static final String ID = "/00000000-0000-7000-8000-000000000000";

    private static final String[][] ROUTES = {
        {"GET", "/api/admin/board-members", ""},
        {"GET", "/api/admin/board-members" + ID, ""},
        {"GET", "/api/admin/partners" + ID, ""},
        {"POST", "/api/admin/board-members", "{}"},
        {"PUT", "/api/admin/board-members" + ID, "{}"},
        {"PUT", "/api/admin/board-members" + ID + "/status", "{}"},
        {"PUT", "/api/admin/board-members/order", "{\"ids\":[]}"},
        {"DELETE", "/api/admin/board-members" + ID, ""},
        {"GET", "/api/admin/partners", ""},
        {"POST", "/api/admin/partners", "{}"},
        {"PUT", "/api/admin/partners" + ID, "{}"},
        {"PUT", "/api/admin/partners/order", "{\"ids\":[]}"},
        {"DELETE", "/api/admin/partners" + ID, ""},
        {"GET", "/api/admin/audiences", ""},
        {"PUT", "/api/admin/audiences/NGO", "{}"},
    };

    @Test
    void withoutSessionAllRoutesRespondWith401() {
        for (var route : ROUTES) {
            assertThat(browser().call(route[0], route[1], route[2]).status())
                    .as(route[0] + " " + route[1])
                    .isEqualTo(401);
        }
    }

    @Test
    void editorGets403OnDeleteEvenForUnknownIds() {
        var editor = openSession("EDITOR").browser();
        assertThat(editor.call("DELETE", "/api/admin/board-members" + ID, "").status())
                .isEqualTo(403);
        assertThat(editor.call("DELETE", "/api/admin/partners" + ID, "").status())
                .isEqualTo(403);
    }

    /** SPEC 007.1 : le trésorier lit le registre mais n'a pas accès au bureau. */
    @Test
    void treasurerGets403OnBoardMembers() {
        var treasurer = openSession("TREASURER").browser();
        for (var route : ROUTES) {
            if (route[1].startsWith("/api/admin/board-members")) {
                assertThat(treasurer.call(route[0], route[1], route[2]).status())
                        .as(route[0] + " " + route[1])
                        .isEqualTo(403);
            }
        }
    }

    @Test
    void editorKeepsMemberAfterRefusedDeletion() {
        var editor = openSession("EDITOR").browser();
        var id = addMember(editor, "A", "R", null);

        expected(editor.call("DELETE", "/api/admin/board-members/" + id, ""), HttpStatus.FORBIDDEN);

        assertThat(publicNames("/api/public/team?lang=fr")).containsExactly("A");
    }

    @Test
    void adminDeletesMemberAndPartner() {
        var admin = openSession("ADMIN").browser();
        var member = addMember(admin, "A", "R", null);
        var partner = addPartner(admin, "P", null);

        expected(admin.call("DELETE", "/api/admin/board-members/" + member, ""), HttpStatus.NO_CONTENT);
        expected(admin.call("DELETE", "/api/admin/partners/" + partner, ""), HttpStatus.NO_CONTENT);

        assertThat(publicNames("/api/public/team?lang=fr")).isEmpty();
        assertThat(publicNames("/api/public/partners")).isEmpty();
        assertThat(auditLogLabels("board-member.deleted")).containsExactly("Membre « A » : supprimé");
    }

    @Test
    void publicRoutesNeedNoSession() {
        expected(browser().get("/api/public/team?lang=fr"), HttpStatus.OK);
        expected(browser().get("/api/public/partners"), HttpStatus.OK);
        expected(browser().get("/api/public/audiences?lang=ar"), HttpStatus.OK);
        expected(browser().get("/api/public/team?lang=de"), HttpStatus.BAD_REQUEST);
    }
}
