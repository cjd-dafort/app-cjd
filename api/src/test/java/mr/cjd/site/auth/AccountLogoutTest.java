package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** SPEC 001.2, scénario 4 : « Se déconnecter » détruit la session côté serveur. */
class AccountLogoutTest extends AuthIntegrationTest {

    @Test
    void logoutDestroysTheSessionOnlyOnThisDevice() {
        var email = address();
        createUser(email, "TREASURER", "ACTIVE");
        var phone = browser();
        var computer = browser();
        connect(phone, email);
        connect(computer, email);

        assertThat(phone.post("/api/auth/deconnexion", "{}").status()).isEqualTo(204);

        assertThat(phone.get("/api/auth/me").status()).isEqualTo(401);
        assertThat(computer.get("/api/auth/me").status()).isEqualTo(200);
        assertThat(jdbc.queryForObject("select count(*) from spring_session", Integer.class))
                .isEqualTo(1);
    }
}
