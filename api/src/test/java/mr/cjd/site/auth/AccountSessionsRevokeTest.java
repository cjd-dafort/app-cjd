package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** SPEC 001.2, scénario 3 et SC-002 : fermeture d'une session ou de toutes les autres. */
class AccountSessionsRevokeTest extends AuthIntegrationTest {

    private JsonNode sessions(TestHttpClient browser) throws Exception {
        return AccountSessionsListTest.JSON.readTree(
                browser.get("/api/auth/me/sessions").body());
    }

    private String otherId(JsonNode list, boolean current) {
        for (var node : list) {
            if (node.get("current").asBoolean() == current) {
                return node.get("id").asText();
            }
        }
        throw new AssertionError("session introuvable");
    }

    @Test
    void closingASessionRefusesThatDeviceAtOnce() throws Exception {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var phone = browser();
        var computer = browser();
        connect(phone, email);
        connect(computer, email);

        var reply = computer.call("DELETE", "/api/auth/me/sessions/" + otherId(sessions(computer), false), "");

        assertThat(reply.status()).isEqualTo(204);
        assertThat(phone.get("/api/auth/me").status()).isEqualTo(401);
        assertThat(computer.get("/api/auth/me").status()).isEqualTo(200);
        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where action = 'SESSIONS_REVOKED'", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void closingOthersKeepsTheCurrentOne() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var phone = browser();
        var computer = browser();
        var tablet = browser();
        connect(phone, email);
        connect(computer, email);
        connect(tablet, email);

        var reply = computer.call("DELETE", "/api/auth/me/sessions?others=true", "");

        assertThat(reply.status()).isEqualTo(204);
        assertThat(phone.get("/api/auth/me").status()).isEqualTo(401);
        assertThat(tablet.get("/api/auth/me").status()).isEqualTo(401);
        assertThat(computer.get("/api/auth/me").status()).isEqualTo(200);
    }

    @Test
    void missingOthersParameterIsRefused() {
        var member = openSession("EDITOR");

        assertThat(member.browser().call("DELETE", "/api/auth/me/sessions", "").status())
                .isEqualTo(400);
    }

    @Test
    void currentSessionCannotBeClosedFromTheList() throws Exception {
        var member = openSession("EDITOR");

        var reply = member.browser()
                .call("DELETE", "/api/auth/me/sessions/" + otherId(sessions(member.browser()), true), "");

        assertThat(reply.status()).isEqualTo(409);
        assertThat(member.browser().get("/api/auth/me").status()).isEqualTo(200);
    }

    @Test
    void unknownOrAlreadyClosedOrForeignSessionIsNoOpWithoutLeak() throws Exception {
        var member = openSession("EDITOR");
        var stranger = openSession("EDITOR");
        var strangerId = otherId(sessions(stranger.browser()), true);

        var foreign = member.browser().call("DELETE", "/api/auth/me/sessions/" + strangerId, "");
        var unknown = member.browser().call("DELETE", "/api/auth/me/sessions/inconnue", "");

        assertThat(foreign.status()).isEqualTo(204);
        assertThat(unknown.status()).isEqualTo(204);
        assertThat(foreign.body()).isEqualTo(unknown.body());
        assertThat(stranger.browser().get("/api/auth/me").status()).isEqualTo(200);
    }
}
