package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** SPEC 001.1 : « Mot de passe oublié » (scénarios d'acceptation et cas limites). */
class ForgotPasswordTests extends AuthIntegrationTest {

    private static String reset(String email) {
        return "{\"email\":\"%s\",\"reason\":\"PASSWORD_RESET\"}".formatted(email);
    }

    @Test
    void knownAndUnknownAddressGetIdenticalNeutralResponse() {
        var known = address();
        createUser(known, "EDITOR", "ACTIVE");

        var withAccount = browser().post("/api/auth/link", reset(known));
        var withoutAccount = browser().post("/api/auth/link", reset(address()));

        assertThat(withAccount.status()).isEqualTo(202);
        assertThat(withoutAccount.status()).isEqualTo(202);
        assertThat(withAccount.body()).isEqualTo(withoutAccount.body());
        assertThat(mailpit.wait(known, 1)).hasSize(1);
    }

    @Test
    void addressIsNormalized() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");

        assertThat(browser()
                        .post("/api/auth/link", reset("  " + email.toUpperCase() + " "))
                        .status())
                .isEqualTo(202);

        assertThat(mailpit.wait(email, 1)).hasSize(1);
    }

    @Test
    void disabledOrInvitedAccountGetsNoTokenAndNoEmail() {
        var disabled = address();
        var invited = address();
        createUser(disabled, "EDITOR", "DISABLED");
        createUser(invited, "EDITOR", "INVITED");

        assertThat(browser().post("/api/auth/link", reset(disabled)).status()).isEqualTo(202);
        assertThat(browser().post("/api/auth/link", reset(invited)).status()).isEqualTo(202);

        mailpit.verifyNone(disabled);
        mailpit.verifyNone(invited);
        assertThat(jdbc.queryForObject("select count(*) from login_token", Integer.class))
                .isZero();
    }

    @Test
    void beyondThreeRequestsPerAddressTheResponseStaysNeutralWithoutMoreEmail() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var browser = browser();

        for (int i = 0; i < 5; i++) {
            assertThat(browser.post("/api/auth/link", reset(email)).status()).isEqualTo(202);
        }

        assertThat(mailpit.wait(email, 3)).hasSize(3);
        assertThat(mailpit.messagesFor(email)).hasSize(3);
    }

    @Test
    void perIpLimitStillAnswers429() {
        var attacker = browser().fromIp("203.0.113.90");
        for (int i = 0; i < 20; i++) {
            assertThat(attacker.post("/api/auth/link", reset(address())).status())
                    .isEqualTo(202);
        }

        assertThat(attacker.post("/api/auth/link", reset(address())).status()).isEqualTo(429);
    }

    @Test
    void linkOpensWithinFifteenMinutesThenIsSingleUse() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var browser = browser();
        browser.post("/api/auth/link", reset(email));
        var token = mailpit.token(mailpit.wait(email, 1).get(0));

        var opening = browser.post("/api/auth/link/" + token, "{}");

        assertThat(opening.status()).isEqualTo(200);
        assertThat(opening.body()).contains("\"destination\":\"PASSWORD\"");
        assertThat(browser.get("/api/auth/me").status()).isEqualTo(200);
        assertThat(browser().post("/api/auth/link/" + token, "{}").status()).isEqualTo(410);
    }

    @Test
    void expiredLinkIsRefused() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        browser().post("/api/auth/link", reset(email));
        var token = mailpit.token(mailpit.wait(email, 1).get(0));
        jdbc.update("update login_token set expires_at = now() - interval '1 minute'");

        assertThat(browser().post("/api/auth/link/" + token, "{}").status()).isEqualTo(410);
    }

    @Test
    void newerLinkReplacesTheOlderOne() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var browser = browser();
        browser.post("/api/auth/link", reset(email));
        var old = mailpit.token(mailpit.wait(email, 1).get(0));
        browser.post("/api/auth/link", reset(email));
        mailpit.wait(email, 2);

        assertThat(browser().post("/api/auth/link/" + old, "{}").status()).isEqualTo(410);
    }

    @Test
    void passwordIsSavedOtherSessionsClosedAndJournalLabelsTheReset() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var otherDevice = browser();
        connect(otherDevice, email);
        var browser = browser();
        browser.post("/api/auth/link", reset(email));
        var token = mailpit.token(mailpit.wait(email, 2).get(0));
        browser.post("/api/auth/link/" + token, "{}");

        assertThat(browser.put("/api/auth/me/password", json("password", "nouveau-mot-de-passe"))
                        .status())
                .isEqualTo(204);

        assertThat(otherDevice.get("/api/auth/me").status()).isEqualTo(401);
        assertThat(browser.get("/api/auth/me").status()).isEqualTo(200);
        assertThat(jdbc.queryForObject("select label from audit_log where action = 'PASSWORD_CHANGED'", String.class))
                .isEqualTo("Réinitialisation du mot de passe");
        assertThat(browser()
                        .post("/api/auth/login", identifiers(email, "nouveau-mot-de-passe"))
                        .status())
                .isEqualTo(200);
    }

    @Test
    void passwordLengthBounds() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var browser = browser();
        connect(browser, email);

        assertThat(browser.put("/api/auth/me/password", json("password", "123456789"))
                        .status())
                .isEqualTo(400);
        assertThat(browser.put("/api/auth/me/password", json("password", "a".repeat(129)))
                        .status())
                .isEqualTo(400);
        assertThat(browser.put("/api/auth/me/password", json("password", "a".repeat(128)))
                        .status())
                .isEqualTo(204);
    }

    @Test
    void passwordCanBeDefinedWithoutPreviousOne() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var browser = browser();
        connect(browser, email);

        assertThat(browser.put("/api/auth/me/password", json("password", "premier-mot-de-passe"))
                        .status())
                .isEqualTo(204);
        assertThat(jdbc.queryForObject("select password_hash from users where email = ?", String.class, email))
                .isNotNull();
    }

    @Test
    void regularChangeKeepsTheChangeLabel() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var browser = browser();
        connect(browser, email);

        browser.put("/api/auth/me/password", json("password", "premier-mot-de-passe"));

        assertThat(jdbc.queryForObject("select label from audit_log where action = 'PASSWORD_CHANGED'", String.class))
                .isEqualTo("Changement de mot de passe");
    }

    @Test
    void passwordWithoutSessionIs401() {
        assertThat(browser()
                        .put("/api/auth/me/password", json("password", "mot-de-passe-valable"))
                        .status())
                .isEqualTo(401);
    }

    @Test
    void leavingWithoutSavingKeepsSessionAndPasswordUnchanged() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        definePassword(email, "ancien-mot-de-passe");
        var browser = browser();
        browser.post("/api/auth/link", reset(email));
        var token = mailpit.token(mailpit.wait(email, 1).get(0));
        browser.post("/api/auth/link/" + token, "{}");

        // Aucun PUT : la personne ferme la page.
        assertThat(browser.get("/api/auth/me").status()).isEqualTo(200);
        assertThat(browser().post("/api/auth/link/" + token, "{}").status()).isEqualTo(410);
        assertThat(browser()
                        .post("/api/auth/login", identifiers(email, "ancien-mot-de-passe"))
                        .status())
                .isEqualTo(200);
    }
}
