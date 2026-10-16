package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class LastActivityFilterTests extends AuthIntegrationTest {

    @Test
    void lastActivityIsUpdatedAtMostOncePerInterval() {
        var email = address();
        var id = createUser(email, "EDITOR", "ACTIVE");
        var browser = browser();
        connect(browser, email);

        jdbc.update("update users set last_activity = null where id = ?", id);
        browser.get("/api/auth/me");
        assertThat(lastActivity(id)).isNotNull();

        jdbc.update("update users set last_activity = null where id = ?", id);
        browser.get("/api/auth/me"); // dans l'intervalle de 5 minutes : pas de nouvelle écriture
        assertThat(lastActivity(id)).isNull();
    }

    private Object lastActivity(java.util.UUID id) {
        return jdbc.queryForObject("select last_activity from users where id = ?", Object.class, id);
    }
}
