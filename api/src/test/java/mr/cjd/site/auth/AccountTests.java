package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.session.jdbc.JdbcIndexedSessionRepository;

/** Déconnexion, mot de passe et expiration des sessions (US4, FR-009). */
class AccountTests extends AuthIntegrationTest {

    private static final long THIRTY_DAYS_MS = 30L * 24 * 3600 * 1000;

    @Autowired
    private JdbcIndexedSessionRepository sessions;

    private int sessionsEnBase() {
        return jdbc.queryForObject("select count(*) from spring_session", Integer.class);
    }

    @Test
    void logoutDestroysSession() {
        var member = openSession("EDITOR");
        assertThat(sessionsEnBase()).isEqualTo(1);

        var response = member.browser().post("/api/auth/deconnexion", "{}");

        assertThat(response.status()).isEqualTo(204);
        assertThat(member.browser().get("/api/auth/me").status()).isEqualTo(401);
        assertThat(sessionsEnBase()).as("la session est supprimée côté serveur").isZero();
    }

    @Test
    void logoutClearsSessionCookie() {
        var member = openSession("EDITOR");

        var response = member.browser().post("/api/auth/deconnexion", "{}");

        assertThat(String.join(" | ", response.headers().allValues("Set-Cookie")))
                .contains("SESSION=")
                .contains("Max-Age=0");
    }

    @Test
    void logoutRequiresSession() {
        assertThat(browser().post("/api/auth/deconnexion", "{}").status()).isEqualTo(401);
    }

    @Test
    void logoutClosesOnlyCurrentSession() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var phone = browser();
        var computer = browser();
        connect(phone, email);
        connect(computer, email);

        phone.post("/api/auth/deconnexion", "{}");

        assertThat(phone.get("/api/auth/me").status()).isEqualTo(401);
        assertThat(computer.get("/api/auth/me").status()).isEqualTo(200);
    }

    @Test
    void changingPasswordClosesOtherSessions() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var phone = browser();
        var computer = browser();
        var tablet = browser();
        connect(phone, email);
        connect(computer, email);
        connect(tablet, email);

        var response = computer.put("/api/auth/me/password", json("password", "nouveau-mot-de-passe"));

        assertThat(response.status()).isEqualTo(204);
        // US4.2 : la session courante reste ouverte, les autres sont fermées.
        assertThat(computer.get("/api/auth/me").status()).isEqualTo(200);
        assertThat(phone.get("/api/auth/me").status()).isEqualTo(401);
        assertThat(tablet.get("/api/auth/me").status()).isEqualTo(401);
    }

    @Test
    void changingPasswordLeavesOtherAccountsSessionsAlone() {
        var me = openSession("EDITOR");
        var other = openSession("EDITOR");

        me.browser().put("/api/auth/me/password", json("password", "nouveau-mot-de-passe"));

        assertThat(other.browser().get("/api/auth/me").status()).isEqualTo(200);
    }

    @Test
    void sessionExpiresAfterThirtyDaysOfInactivity() {
        var member = openSession("EDITOR");
        // FR-009 : 30 jours d'inactivité maximale, réglés dans la configuration.
        assertThat(jdbc.queryForObject("select max_inactive_interval from spring_session", Integer.class))
                .isEqualTo(30 * 24 * 3600);

        moveSessionsBack(THIRTY_DAYS_MS + 60_000);

        assertThat(member.browser().get("/api/auth/me").status()).isEqualTo(401);
        sessions.cleanUpExpiredSessions();
        assertThat(sessionsEnBase()).as("la session expirée est nettoyée").isZero();
    }

    @Test
    void sessionActiveForTwentyNineDaysStaysValid() {
        var member = openSession("EDITOR");

        moveSessionsBack(29L * 24 * 3600 * 1000);

        assertThat(member.browser().get("/api/auth/me").status()).isEqualTo(200);
    }

    /** L'expiration est calculée par Spring Session à partir des dates en base, pas par le Clock de l'application. */
    private void moveSessionsBack(long milliseconds) {
        jdbc.update(
                "update spring_session set last_access_time = last_access_time - ?, expiry_time = expiry_time - ?",
                milliseconds,
                milliseconds);
    }
}
