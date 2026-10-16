package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Invitation et renvoi d'invitation par l'administrateur (US3.1, clarification 4). */
class InvitationTests extends AuthIntegrationTest {

    @Test
    void adminInvitesMemberWithSevenDayLink() {
        var admin = openSession("ADMIN");
        var invited = address();

        var response = admin.browser().post("/api/admin/users", invitation("Oumar Sow", invited, "EDITOR"));

        assertThat(response.status()).isEqualTo(201);
        assertThat(response.body())
                .contains("\"status\":\"INVITED\"")
                .contains("\"role\":\"EDITOR\"")
                .contains("\"initials\":\"OS\"")
                .doesNotContain("passwordHash");
        var id = mailpit.wait(invited, 1).get(0);
        assertThat(mailpit.content(id)).contains("Invitation au backoffice").contains("7 jours");
        var durationSeconds = jdbc.queryForObject(
                "select extract(epoch from (expires_at - created_at)) from login_token where type = 'INVITATION'",
                Double.class);
        assertThat(durationSeconds).isBetween(7 * 86400.0 - 5, 7 * 86400.0 + 5);
        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where action = 'INVITATION' and user_id = ?",
                        Integer.class,
                        admin.id()))
                .isEqualTo(1);
    }

    @Test
    void invitedUserOpensInvitationAndBecomesActive() {
        var admin = openSession("ADMIN");
        var invited = address();
        admin.browser().post("/api/admin/users", invitation("Oumar Sow", invited, "EDITOR"));
        var token = mailpit.token(mailpit.wait(invited, 1).get(0));

        var invitedBrowser = browser();
        var login = invitedBrowser.post("/api/auth/link/" + token, "{}");

        assertThat(login.status()).isEqualTo(200);
        assertThat(login.body()).contains("\"role\":\"EDITOR\"");
        assertThat(jdbc.queryForObject("select status from users where email = ?", String.class, invited))
                .isEqualTo("ACTIVE");
        assertThat(invitedBrowser.get("/api/auth/me").status()).isEqualTo(200);
    }

    @Test
    void alreadyUsedAddressGives409() {
        var admin = openSession("ADMIN");
        var existante = address();
        createUser(existante, "EDITOR", "ACTIVE");

        var identical = admin.browser().post("/api/admin/users", invitation("Autre", existante, "EDITOR"));
        var otherCase =
                admin.browser().post("/api/admin/users", invitation("Autre", " " + existante.toUpperCase(), "EDITOR"));

        assertThat(identical.status()).isEqualTo(409);
        assertThat(identical.body()).contains("déjà utilisée");
        assertThat(otherCase.status()).isEqualTo(409);
        mailpit.verifyNone(existante);
    }

    @Test
    void invalidInvitationGives400() {
        var admin = openSession("ADMIN");

        var response = admin.browser().post("/api/admin/users", "{\"name\":\"\",\"email\":\"pas-une-adresse\"}");

        assertThat(response.status()).isEqualTo(400);
        assertThat(response.body())
                .contains("Saisissez le nom du membre")
                .contains("Adresse e-mail invalide")
                .contains("Choisissez un rôle");
    }

    @Test
    void resentInvitationCancelsPreviousOne() {
        var admin = openSession("ADMIN");
        var invited = address();
        var created = admin.browser().post("/api/admin/users", invitation("Oumar Sow", invited, "EDITOR"));
        var invitedId = jdbc.queryForObject("select id from users where email = ?", String.class, invited);
        assertThat(created.status()).isEqualTo(201);
        var old = mailpit.token(mailpit.wait(invited, 1).get(0));

        var resend = admin.browser().post("/api/admin/users/" + invitedId + "/invitation", "{}");

        assertThat(resend.status()).isEqualTo(204);
        var fresh = mailpit.token(mailpit.wait(invited, 2).get(0));
        assertThat(fresh).isNotEqualTo(old);
        assertThat(browser().post("/api/auth/link/" + old, "{}").status()).isEqualTo(410);
        assertThat(browser().post("/api/auth/link/" + fresh, "{}").status()).isEqualTo(200);
        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where action = 'INVITATION_RESENT'", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void resendingOnNonInvitedAccountGives409() {
        var admin = openSession("ADMIN");
        var active = createUser(address(), "EDITOR", "ACTIVE");

        var response = admin.browser().post("/api/admin/users/" + active + "/invitation", "{}");

        assertThat(response.status()).isEqualTo(409);
        assertThat(admin.browser()
                        .post("/api/admin/users/" + java.util.UUID.randomUUID() + "/invitation", "{}")
                        .status())
                .isEqualTo(404);
    }

    @Test
    void listShowsNameEmailRoleMethodAndLastActivity() {
        var admin = openSession("ADMIN");
        var withPassword = address();
        createUser(withPassword, "EDITOR", "ACTIVE");
        definePassword(withPassword, "un-bon-mot-de-passe");
        createUser(address(), "EDITOR", "INVITED");

        var response = admin.browser().get("/api/admin/users");

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.body())
                .contains("\"email\":\"" + admin.email() + "\"")
                .contains("\"loginMethod\":\"PASSWORD\"")
                .contains("\"loginMethod\":\"LINK\"")
                .contains("\"status\":\"INVITED\"")
                .contains("\"lastActivity\"")
                .doesNotContain("passwordHash")
                .doesNotContain("password");
        // FR-008 : les administrateurs d'abord.
        assertThat(response.body().indexOf("\"role\":\"ADMIN\""))
                .isLessThan(response.body().indexOf("\"role\":\"EDITOR\""));
    }

    @Test
    void unopenedInvitationExpiresAfterSevenDaysAndAccountStaysInvited() {
        var admin = openSession("ADMIN");
        var invited = address();
        admin.browser().post("/api/admin/users", invitation("Oumar Sow", invited, "EDITOR"));
        var invitedId = jdbc.queryForObject("select id from users where email = ?", String.class, invited);
        var old = mailpit.token(mailpit.wait(invited, 1).get(0));

        // Sept jours et une minute plus tard : le lien a expiré.
        jdbc.update("update login_token set expires_at = now() - interval '1 minute' where type = 'INVITATION'");

        var attempt = browser().post("/api/auth/link/" + old, "{}");
        assertThat(attempt.status()).isEqualTo(410);
        assertThat(jdbc.queryForObject("select status from users where email = ?", String.class, invited))
                .isEqualTo("INVITED");

        // L'administrateur renvoie l'invitation : le nouveau lien fonctionne.
        assertThat(admin.browser()
                        .post("/api/admin/users/" + invitedId + "/invitation", "{}")
                        .status())
                .isEqualTo(204);
        var fresh = mailpit.token(mailpit.wait(invited, 2).get(0));
        assertThat(browser().post("/api/auth/link/" + fresh, "{}").status()).isEqualTo(200);
        assertThat(jdbc.queryForObject("select status from users where email = ?", String.class, invited))
                .isEqualTo("ACTIVE");
    }
}
