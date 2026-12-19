package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** SPEC 001.2, scénario 1 : identité et liste des sessions du seul compte connecté. */
class AccountSessionsListTest extends AuthIntegrationTest {

    static final ObjectMapper JSON = new ObjectMapper();

    @ParameterizedTest
    @ValueSource(strings = {"ADMIN", "EDITOR", "TREASURER"})
    void meReturnsNameEmailAndRole(String role) throws Exception {
        var member = openSession(role);

        var reply = member.browser().get("/api/auth/me");

        assertThat(reply.status()).isEqualTo(200);
        var body = JSON.readTree(reply.body());
        assertThat(body.get("name").asText()).isEqualTo("Membre de test");
        assertThat(body.get("email").asText()).isEqualTo(member.email());
        assertThat(body.get("role").asText()).isEqualTo(role);
    }

    @Test
    void listsOnlyOwnSessionsAndMarksCurrent() throws Exception {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var phone = browser();
        var computer = browser();
        connect(phone, email);
        connect(computer, email);
        var other = openSession("EDITOR");

        var reply = computer.get("/api/auth/me/sessions");

        assertThat(reply.status()).isEqualTo(200);
        JsonNode list = JSON.readTree(reply.body());
        assertThat(list).hasSize(2);
        assertThat(list.findValues("current").stream().filter(JsonNode::asBoolean))
                .hasSize(1);
        assertThat(reply.body()).doesNotContain("SESSION");
        assertThat(other.browser().get("/api/auth/me/sessions").body()).isNotEqualTo(reply.body());
        var ids = list.findValues("id").stream().map(JsonNode::asString).toList();
        assertThat(ids)
                .doesNotContainAnyElementsOf(jdbc.queryForList("select session_id from spring_session", String.class));
        assertThat(list.get(0).get("lastActivity").asText()).isNotBlank();
    }
}
