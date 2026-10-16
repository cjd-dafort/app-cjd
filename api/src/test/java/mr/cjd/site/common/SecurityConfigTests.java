package mr.cjd.site.common;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;

class SecurityConfigTests extends AuthIntegrationTest {

    @Test
    void adminRouteWithoutSessionRespondsWith401ProblemJson() {
        var response = browser().get("/api/admin/test-reserved");
        assertThat(response.status()).isEqualTo(401);
        assertThat(response.header("Content-Type")).contains("application/problem+json");
    }

    @Test
    void loggedInEditorGets403OnReservedRoute() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var browser = browser();
        assertThat(connect(browser, email).status()).isEqualTo(200);

        var response = browser.get("/api/admin/test-reserved");
        assertThat(response.status()).isEqualTo(403);
        assertThat(response.body()).contains("Accès réservé aux administrateurs");
    }

    @Test
    void loggedInAdminPassesOnReservedRoute() {
        var email = address();
        createUser(email, "ADMIN", "ACTIVE");
        var browser = browser();
        connect(browser, email);

        assertThat(browser.get("/api/admin/test-reserved").status()).isEqualTo(200);
    }

    @Test
    void publicApiSetsNoCookieAtAll() {
        // SPEC 008, FR-007 : le site public ne dépose aucun cookie, pas même le jeton CSRF.
        for (var path : java.util.List.of(
                "/api/public/settings?lang=fr",
                "/api/public/hero?lang=fr",
                "/api/public/about?lang=ar",
                "/api/public/team?lang=fr",
                "/api/public/sitemap.xml")) {
            var response = browser().get(path);
            assertThat(response.status()).as(path).isEqualTo(200);
            assertThat(response.headers().allValues("Set-Cookie")).as(path).isEmpty();
        }
        // Les médias (servis par l'API en développement, par le proxy en production) non plus, même introuvables.
        assertThat(browser().get("/media/2026/10/inconnu.webp").headers().allValues("Set-Cookie"))
                .isEmpty();
    }

    @Test
    void meWithoutSessionRespondsWith401ButSetsCsrfCookie() {
        var browser = browser();
        var response = browser.get("/api/auth/me");
        assertThat(response.status()).isEqualTo(401);
        assertThat(browser.cookie("XSRF-TOKEN")).isNotBlank();
    }

    @Test
    void requestWithoutSessionCreatesNoSessionInDatabase() {
        var browser = browser();
        browser.get("/api/admin/users");
        browser.get("/api/auth/me");
        browser.post("/api/auth/link", json("email", address()));

        assertThat(jdbc.queryForObject("select count(*) from spring_session", Integer.class))
                .isZero();
        assertThat(browser.cookie("SESSION")).isNull();
    }

    @Test
    void writeWithoutCsrfTokenIsRejected() {
        assertThat(browser()
                        .postWithoutCsrf("/api/auth/link", json("email", address()))
                        .status())
                .isEqualTo(403);
    }

    @Test
    void sessionIsAnHttpOnlyLaxCookie() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var browser = browser();
        browser.post("/api/auth/link", json("email", email));
        var response = browser.post(
                "/api/auth/link/" + mailpit.token(mailpit.wait(email, 1).get(0)), "{}");

        assertThat(response.status()).isEqualTo(200);
        var cookies = String.join(" | ", response.headers().allValues("Set-Cookie"));
        assertThat(cookies).contains("SESSION=").contains("HttpOnly").contains("SameSite=Lax");
    }
}
