package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.auth.infra.RevocationSessions;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.session.FindByIndexNameSessionRepository;

class RevocationSessionsTests extends AuthIntegrationTest {

    @Autowired
    private RevocationSessions revocation;

    @Autowired
    private FindByIndexNameSessionRepository<?> sessions;

    @Test
    void revokeAllClosesAllUserSessions() {
        var email = address();
        var id = createUser(email, "EDITOR", "ACTIVE");
        var phone = browser();
        var computer = browser();
        connect(phone, email);
        connect(computer, email);
        assertThat(sessions.findByPrincipalName(id.toString())).hasSize(2);

        revocation.revokeAll(id);

        assertThat(phone.get("/api/auth/me").status()).isEqualTo(401);
        assertThat(computer.get("/api/auth/me").status()).isEqualTo(401);
    }

    @Test
    void revokeExceptSkipsCurrentSessionAndLeavesItOpen() {
        var email = address();
        var id = createUser(email, "EDITOR", "ACTIVE");
        var phone = browser();
        var computer = browser();
        connect(phone, email);
        connect(computer, email);

        var kept =
                sessions.findByPrincipalName(id.toString()).keySet().iterator().next();
        revocation.revokeExcept(id, kept);

        var open = (phone.get("/api/auth/me").status() == 200 ? 1 : 0)
                + (computer.get("/api/auth/me").status() == 200 ? 1 : 0);
        assertThat(open).isEqualTo(1);
        assertThat(sessions.findByPrincipalName(id.toString())).containsOnlyKeys(kept);
    }
}
