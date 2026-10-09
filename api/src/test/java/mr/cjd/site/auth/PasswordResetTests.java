package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** « Mot de passe oublié ? » (US2.4) et changement de mot de passe. */
class PasswordResetTests extends AuthIntegrationTest {

    private static String reason(String email, String reason) {
        return "{\"email\":\"%s\",\"reason\":\"%s\"}".formatted(email, reason);
    }

    @Test
    void resetLinkLeadsToPasswordChange() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        definePassword(email, "ancien-mot-de-passe");
        var browser = browser();

        assertThat(browser.post("/api/auth/link", reason(email, "PASSWORD_RESET"))
                        .status())
                .isEqualTo(202);
        var id = mailpit.wait(email, 1).get(0);
        assertThat(mailpit.content(id)).contains("Réinitialisation de votre mot de passe");
        var login = browser.post("/api/auth/link/" + mailpit.token(id), "{}");

        assertThat(login.status()).isEqualTo(200);
        assertThat(login.body()).contains("\"destination\":\"PASSWORD\"");

        // La personne est connectée : elle choisit un nouveau mot de passe, ancien refusé, nouveau accepté.
        assertThat(browser.put("/api/auth/me/password", json("password", "nouveau-mot-de-passe"))
                        .status())
                .isEqualTo(204);
        assertThat(browser()
                        .post("/api/auth/login", identifiers(email, "ancien-mot-de-passe"))
                        .status())
                .isEqualTo(401);
        assertThat(browser()
                        .post("/api/auth/login", identifiers(email, "nouveau-mot-de-passe"))
                        .status())
                .isEqualTo(200);
        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where action = 'PASSWORD_CHANGED'", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void loginAndResetLinksAreIndependent() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var browser = browser();
        browser.post("/api/auth/link", json("email", email));
        mailpit.wait(email, 1);
        browser.post("/api/auth/link", reason(email, "PASSWORD_RESET"));
        var ids = mailpit.wait(email, 2);

        // Demander une réinitialisation n'annule pas le lien de connexion déjà envoyé (types distincts).
        var types = jdbc.queryForList("select type from login_token order by type", String.class);
        assertThat(types).containsExactly("LOGIN", "PASSWORD_RESET");
        assertThat(ids).hasSize(2);
    }

    @Test
    void passwordUnderTenCharactersIsRejected() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var browser = browser();
        connect(browser, email);

        var response = browser.put("/api/auth/me/password", json("password", "court"));

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.body()).contains("au moins 10 caractères").contains("\"field\":\"password\"");
        assertThat(jdbc.queryForObject("select password_hash from users where email = ?", String.class, email))
                .isNull();
    }

    @Test
    void tenCharactersAreEnough() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var browser = browser();
        connect(browser, email);

        assertThat(browser.put("/api/auth/me/password", json("password", "0123456789"))
                        .status())
                .isEqualTo(204);
        assertThat(jdbc.queryForObject("select password_hash from users where email = ?", String.class, email))
                .startsWith("{argon2}");
    }

    @Test
    void changingPasswordRequiresSession() {
        assertThat(browser()
                        .put("/api/auth/me/password", json("password", "nouveau-mot-de-passe"))
                        .status())
                .isEqualTo(401);
    }

    @Test
    void unknownReasonGives400() {
        assertThat(browser().post("/api/auth/link", reason(address(), "OTHER")).status())
                .isEqualTo(400);
    }

    @Test
    void openingResetLinkClosesOtherSessionsWithoutWaitingForNewPassword() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var phone = browser();
        var computer = browser();
        connect(phone, email);
        connect(computer, email);

        var newDevice = browser();
        newDevice.post("/api/auth/link", reason(email, "PASSWORD_RESET"));
        var token = mailpit.token(mailpit.wait(email, 3).get(0));
        var login = newDevice.post("/api/auth/link/" + token, "{}");

        // La personne n'a pas encore choisi de mot de passe (elle peut fermer la page) : les anciens appareils
        // sont déjà déconnectés, et le nouveau est connecté.
        assertThat(login.body()).contains("\"destination\":\"PASSWORD\"");
        assertThat(newDevice.get("/api/auth/me").status()).isEqualTo(200);
        assertThat(phone.get("/api/auth/me").status()).isEqualTo(401);
        assertThat(computer.get("/api/auth/me").status()).isEqualTo(401);
    }
}
