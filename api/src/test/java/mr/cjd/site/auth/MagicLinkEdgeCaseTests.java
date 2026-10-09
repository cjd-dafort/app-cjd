package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Cas limites de la spec : plusieurs liens, autre appareil, normalisation, limitation de débit. */
class MagicLinkEdgeCaseTests extends AuthIntegrationTest {

    @Test
    void onlyLastRequestedLinkIsValid() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var browser = browser();
        browser.post("/api/auth/link", json("email", email));
        mailpit.wait(email, 1);
        browser.post("/api/auth/link", json("email", email));
        var ids = mailpit.wait(email, 2); // du plus récent au plus ancien
        var recent = mailpit.token(ids.get(0));
        var old = mailpit.token(ids.get(1));

        assertThat(browser().post("/api/auth/link/" + old, "{}").status()).isEqualTo(410);
        assertThat(browser().post("/api/auth/link/" + recent, "{}").status()).isEqualTo(200);
    }

    @Test
    void linkIsAcceptedOnAnotherDevice() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var computer = browser();
        var phone = browser();

        computer.post("/api/auth/link", json("email", email));
        var token = mailpit.token(mailpit.wait(email, 1).get(0));

        // Clarification 1 : la session s'ouvre sur l'appareil qui ouvre le lien.
        assertThat(phone.post("/api/auth/link/" + token, "{}").status()).isEqualTo(200);
        assertThat(phone.get("/api/auth/me").status()).isEqualTo(200);
        assertThat(computer.get("/api/auth/me").status()).isEqualTo(401);
    }

    @Test
    void emailIsNormalized() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");

        var input = "  " + email.toUpperCase() + " ";
        assertThat(browser().post("/api/auth/link", json("email", input)).status())
                .isEqualTo(202);

        assertThat(mailpit.wait(email, 1)).hasSize(1);
    }

    @Test
    void threeRequestsPerFifteenMinutesAtMost() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var browser = browser();

        for (int i = 0; i < 3; i++) {
            assertThat(browser.post("/api/auth/link", json("email", email)).status())
                    .isEqualTo(202);
        }
        var fourth = browser.post("/api/auth/link", json("email", email));

        assertThat(fourth.status()).isEqualTo(429);
        assertThat(fourth.header("Retry-After")).isNotNull();
        // La limite vaut aussi pour une adresse inconnue : elle ne révèle rien sur l'existence du compte.
        var unknown = address();
        for (int i = 0; i < 3; i++) {
            browser.post("/api/auth/link", json("email", unknown));
        }
        assertThat(browser.post("/api/auth/link", json("email", unknown)).status())
                .isEqualTo(429);
    }

    @Test
    void invitedOrDisabledAccountGetsNeutralResponseWithoutEmail() {
        var invited = address();
        var disabled = address();
        createUser(invited, "EDITOR", "INVITED");
        createUser(disabled, "EDITOR", "DISABLED");

        assertThat(browser().post("/api/auth/link", json("email", invited)).status())
                .isEqualTo(202);
        assertThat(browser().post("/api/auth/link", json("email", disabled)).status())
                .isEqualTo(202);

        mailpit.verifyNone(invited);
        mailpit.verifyNone(disabled);
    }

    @Test
    void accountDisabledBetweenRequestAndOpeningDoesNotLogIn() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        browser().post("/api/auth/link", json("email", email));
        var token = mailpit.token(mailpit.wait(email, 1).get(0));

        jdbc.update("update users set status = 'DISABLED' where email = ?", email);

        assertThat(browser().post("/api/auth/link/" + token, "{}").status()).isEqualTo(410);
    }
}
