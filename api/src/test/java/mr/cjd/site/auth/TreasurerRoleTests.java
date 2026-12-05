package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** SPEC 013, FR-012 : le rôle Trésorier existe, s'attribue par invitation ou changement de rôle, et se voit dans /me. */
class TreasurerRoleTests extends AuthIntegrationTest {

    @Test
    void adminInvitesATreasurer() {
        var admin = openSession("ADMIN");
        var response = admin.browser().post("/api/admin/users", invitation("Dialla C.", address(), "TREASURER"));
        assertThat(response.status()).as(response.body()).isEqualTo(201);
        assertThat(response.body()).contains("\"role\":\"TREASURER\"");
    }

    @Test
    void adminTurnsAnEditorIntoATreasurer() {
        var admin = openSession("ADMIN");
        var editor = createUser(address(), "EDITOR", "ACTIVE");
        var response = admin.browser().patch("/api/admin/users/" + editor, "{\"role\":\"TREASURER\"}");
        assertThat(response.status()).as(response.body()).isEqualTo(200);
        assertThat(response.body()).contains("\"role\":\"TREASURER\"");
    }

    @Test
    void treasurerSessionShowsItsRole() {
        var treasurer = openSession("TREASURER");
        var me = treasurer.browser().get("/api/auth/me");
        assertThat(me.status()).isEqualTo(200);
        assertThat(me.body()).contains("\"role\":\"TREASURER\"");
        // le trésorier n'est pas administrateur : la gestion des utilisateurs lui est refusée
        assertThat(treasurer.browser().get("/api/admin/users").status()).isEqualTo(403);
    }
}
