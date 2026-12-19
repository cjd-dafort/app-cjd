package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** SPEC 001.2, scénario 2 et SC-003 : changement de mot de passe depuis « Mon compte ». */
class AccountPasswordTest extends AuthIntegrationTest {

    @Test
    void passwordIsSavedAndOtherSessionsClosed() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        var phone = browser();
        var computer = browser();
        connect(phone, email);
        connect(computer, email);

        var reply = computer.put("/api/auth/me/password", json("password", "un-mot-de-passe-solide"));

        assertThat(reply.status()).isEqualTo(204);
        assertThat(computer.get("/api/auth/me").status()).isEqualTo(200);
        assertThat(phone.get("/api/auth/me").status()).isEqualTo(401);
        assertThat(browser()
                        .post("/api/auth/login", identifiers(email, "un-mot-de-passe-solide"))
                        .status())
                .isEqualTo(200);
    }

    @Test
    void tooShortPasswordIsRefusedAndNothingChanges() {
        var member = openSession("EDITOR");

        var reply = member.browser().put("/api/auth/me/password", json("password", "court"));

        assertThat(reply.status()).isEqualTo(400);
        assertThat(jdbc.queryForObject("select password_hash from users where id = ?", String.class, member.id()))
                .isNull();
    }

    @Test
    void passwordIsNeverWrittenToTheJournal() {
        var member = openSession("EDITOR");
        var secret = "secret-introuvable-12345";

        member.browser().put("/api/auth/me/password", json("password", secret));

        var rows = jdbc.queryForList("select * from audit_log");
        assertThat(rows.toString()).doesNotContain(secret);
        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where action = 'PASSWORD_CHANGED'", Integer.class))
                .isEqualTo(1);
    }
}
