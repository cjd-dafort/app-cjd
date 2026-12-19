package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** SPEC 001.2, scénario 5 : renommer son compte. */
class AccountRenameTest extends AuthIntegrationTest {

    @Test
    void renameStripsNameAndWritesJournal() throws Exception {
        var member = openSession("EDITOR");
        jdbc.update("insert into audit_log (user_id, action, content_type, content_id, label, created_at)"
                + " select id, 'OLD', 'USER', id::text, 'Ancienne entrée', now() from users");
        var before =
                jdbc.queryForObject("select count(*) from audit_log where label = 'Ancienne entrée'", Integer.class);

        var reply = member.browser().patch("/api/auth/me", json("name", "  Aïcha Mint Ahmed  "));

        assertThat(reply.status()).isEqualTo(200);
        assertThat(AccountSessionsListTest.JSON
                        .readTree(reply.body())
                        .get("name")
                        .asText())
                .isEqualTo("Aïcha Mint Ahmed");
        assertThat(jdbc.queryForObject("select name from users where id = ?", String.class, member.id()))
                .isEqualTo("Aïcha Mint Ahmed");
        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where action = 'ACCOUNT_RENAMED'", Integer.class))
                .isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from audit_log where label = 'Ancienne entrée'", Integer.class))
                .isEqualTo(before);
        assertThat(member.browser().get("/api/auth/me").body()).contains("Aïcha Mint Ahmed");
    }

    @Test
    void emptyBlankOrTooLongNameIsRefused() {
        var member = openSession("EDITOR");

        for (var name : new String[] {"", "     ", "x".repeat(101)}) {
            assertThat(member.browser()
                            .patch("/api/auth/me", json("name", name))
                            .status())
                    .as(name.length() + " caractères")
                    .isEqualTo(400);
        }
        assertThat(jdbc.queryForObject("select name from users where id = ?", String.class, member.id()))
                .isEqualTo("Membre de test");
    }

    @Test
    void hundredCharactersIsAccepted() {
        var member = openSession("EDITOR");

        assertThat(member.browser()
                        .patch("/api/auth/me", json("name", "x".repeat(100)))
                        .status())
                .isEqualTo(200);
    }
}
