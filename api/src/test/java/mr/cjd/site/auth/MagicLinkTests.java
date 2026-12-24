package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Scénarios d'acceptation de la user story 1 (spec.md). */
class MagicLinkTests extends AuthIntegrationTest {

    @Test
    void activeAccountReceivesLoginLink() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");

        var response = browser().post("/api/auth/link", json("email", email));

        assertThat(response.status()).isEqualTo(202);
        var id = mailpit.wait(email, 1).get(0);
        assertThat(mailpit.content(id)).contains("/login/link/");
    }

    @Test
    void unknownAddressGetsSameResponseWithoutEmail() {
        var connue = address();
        var unknown = address();
        createUser(connue, "EDITOR", "ACTIVE");

        var forKnown = browser().post("/api/auth/link", json("email", connue));
        var forUnknown = browser().post("/api/auth/link", json("email", unknown));

        // FR-003 : même statut, même corps, impossible de distinguer les deux cas.
        assertThat(forUnknown.status()).isEqualTo(forKnown.status()).isEqualTo(202);
        assertThat(forUnknown.body()).isEqualTo(forKnown.body());
        mailpit.wait(connue, 1);
        mailpit.verifyNone(unknown);
    }

    @Test
    void validLinkOpensSessionAndIsAudited() {
        var email = address();
        var id = createUser(email, "ADMIN", "ACTIVE");
        var browser = browser();

        var response = connect(browser, email);

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.body()).contains("\"destination\":\"DASHBOARD\"").contains("\"role\":\"ADMIN\"");
        var me = browser.get("/api/auth/me");
        assertThat(me.status()).isEqualTo(200);
        assertThat(me.body()).contains(id.toString()).contains("\"initials\":\"MD\"");
        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where action = 'LOGIN' and user_id = ?", Integer.class, id))
                .isEqualTo(1);
        assertThat(jdbc.queryForObject("select last_activity from users where id = ?", Object.class, id))
                .isNotNull();
    }

    @Test
    void alreadyUsedLinkIsRejected() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        browser().post("/api/auth/link", json("email", email));
        var token = mailpit.token(mailpit.wait(email, 1).get(0));

        assertThat(browser().post("/api/auth/link/" + token, "{}").status()).isEqualTo(200);
        var second = browser().post("/api/auth/link/" + token, "{}");

        assertThat(second.status()).isEqualTo(410);
        assertThat(second.body()).contains("Demandez un nouveau lien");
    }

    @Test
    void expiredLinkIsRejected() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        browser().post("/api/auth/link", json("email", email));
        var token = mailpit.token(mailpit.wait(email, 1).get(0));

        jdbc.update("update login_token set expires_at = now() - interval '1 minute'");

        assertThat(browser().post("/api/auth/link/" + token, "{}").status()).isEqualTo(410);
    }

    @Test
    void unknownLinkIsRejected() {
        assertThat(browser().post("/api/auth/link/" + "Z".repeat(43), "{}").status())
                .isEqualTo(410);
    }

    @Test
    void linkIsValidFor15MinutesAndTokenIsNotStoredInPlainText() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        browser().post("/api/auth/link", json("email", email));
        var token = mailpit.token(mailpit.wait(email, 1).get(0));

        var durationSeconds = jdbc.queryForObject(
                "select extract(epoch from (expires_at - created_at)) from login_token", Double.class);
        assertThat(durationSeconds).isBetween(899.0, 901.0);
        assertThat(jdbc.queryForObject(
                        "select count(*) from login_token where token_hash = convert_to(?, 'UTF8')",
                        Integer.class,
                        token))
                .isZero();
    }

    @Test
    void linkLoginRecordsMethodAndDevice() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        connect(browser().withUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Version/18.0 Safari/604.1"), email);
        assertThat(journal("LOGIN")).containsExactly("Lien e-mail · Safari · iOS");
    }
}
