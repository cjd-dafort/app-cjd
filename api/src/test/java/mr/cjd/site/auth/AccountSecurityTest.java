package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** SPEC 001.2, FR-007, FR-010 et SC-004 : 401 sans session, 403 sans jeton CSRF, isolation entre comptes. */
class AccountSecurityTest extends AuthIntegrationTest {

    @Test
    void everyRouteRequiresASession() {
        var anonymous = browser();

        assertThat(anonymous.get("/api/auth/me/sessions").status()).isEqualTo(401);
        assertThat(anonymous.call("PATCH", "/api/auth/me", json("name", "X")).status())
                .isEqualTo(401);
        assertThat(anonymous
                        .call("DELETE", "/api/auth/me/sessions?others=true", "")
                        .status())
                .isEqualTo(401);
        assertThat(anonymous.call("DELETE", "/api/auth/me/sessions/abc", "").status())
                .isEqualTo(401);
    }

    @Test
    void writesWithoutCsrfTokenAreRefused() {
        var member = openSession("EDITOR");

        assertThat(member.browser()
                        .putWithoutCsrf("/api/auth/me/password", json("password", "mot-de-passe-long"))
                        .status())
                .isEqualTo(403);
        assertThat(member.browser()
                        .postWithoutCsrf("/api/auth/deconnexion", "{}")
                        .status())
                .isEqualTo(403);
    }

    @Test
    void patchAndDeleteWithoutCsrfTokenAreRefused() {
        var member = openSession("EDITOR");

        assertThat(member.browser()
                        .withoutCsrf("PATCH", "/api/auth/me", json("name", "X"))
                        .status())
                .isEqualTo(403);
        assertThat(member.browser()
                        .withoutCsrf("DELETE", "/api/auth/me/sessions?others=true", "")
                        .status())
                .isEqualTo(403);
        assertThat(member.browser()
                        .withoutCsrf("DELETE", "/api/auth/me/sessions/abc", "")
                        .status())
                .isEqualTo(403);
    }

    @Test
    void accountsAreIsolated() throws Exception {
        var first = openSession("EDITOR");
        var second = openSession("EDITOR");

        first.browser().patch("/api/auth/me", json("name", "Premier"));

        assertThat(second.browser().get("/api/auth/me").body()).doesNotContain("Premier");
        assertThat(second.browser().get("/api/auth/me/sessions").body()).doesNotContain(first.email());
        assertThat(AccountSessionsListTest.JSON.readTree(
                        second.browser().get("/api/auth/me/sessions").body()))
                .hasSize(1);
    }
}
