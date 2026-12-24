package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import mr.cjd.site.auth.domain.UserManagementService;
import mr.cjd.site.auth.domain.UserStatus;
import mr.cjd.site.common.ApiError;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** Désactivation, rôle, dernier administrateur, réactivation, journal (US3.3, US3.4, FR-007, FR-010). */
class AccountManagementTests extends AuthIntegrationTest {

    @Autowired
    private UserManagementService management;

    private static String disable() {
        return "{\"status\":\"DISABLED\"}";
    }

    private String status(UUID id) {
        return jdbc.queryForObject("select status from users where id = ?", String.class, id);
    }

    @Test
    void disablingAccountClosesItsSessions() throws InterruptedException {
        var admin = openSession("ADMIN");
        var editor = openSession("EDITOR");
        assertThat(editor.browser().get("/api/auth/me").status()).isEqualTo(200);

        var response = admin.browser().patch("/api/admin/users/" + editor.id(), disable());

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.body()).contains("\"status\":\"DISABLED\"");
        // US3.3 : la session ouverte est fermée immédiatement.
        assertThat(editor.browser().get("/api/auth/me").status()).isEqualTo(401);
        // Et il ne peut plus recevoir de lien de connexion : réponse neutre, aucun nouvel e-mail.
        var alreadyReceived = mailpit.messagesFor(editor.email()).size();
        assertThat(browser()
                        .post("/api/auth/link", json("email", editor.email()))
                        .status())
                .isEqualTo(202);
        Thread.sleep(1500);
        assertThat(mailpit.messagesFor(editor.email())).hasSize(alreadyReceived);
    }

    @Test
    void cannotDisableLastAdmin() {
        var admin = openSession("ADMIN");

        var response = admin.browser().patch("/api/admin/users/" + admin.id(), disable());

        assertThat(response.status()).isEqualTo(409);
        assertThat(response.body()).contains("au moins un administrateur actif");
        assertThat(status(admin.id())).isEqualTo("ACTIVE");
        assertThat(admin.browser().get("/api/auth/me").status()).isEqualTo(200);
    }

    @Test
    void cannotDemoteLastAdmin() {
        var admin = openSession("ADMIN");

        var response = admin.browser().patch("/api/admin/users/" + admin.id(), "{\"role\":\"EDITOR\"}");

        assertThat(response.status()).isEqualTo(409);
        assertThat(jdbc.queryForObject("select role from users where id = ?", String.class, admin.id()))
                .isEqualTo("ADMIN");
    }

    @Test
    void withTwoAdminsOneCanBeDemoted() {
        var admin = openSession("ADMIN");
        var other = openSession("ADMIN");

        var response = admin.browser().patch("/api/admin/users/" + other.id(), "{\"role\":\"EDITOR\"}");

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.body()).contains("\"role\":\"EDITOR\"");
        // Son rôle a changé : sa session est fermée pour qu'il se reconnecte avec le bon rôle.
        assertThat(other.browser().get("/api/auth/me").status()).isEqualTo(401);
    }

    @Test
    void twoConcurrentDisablesLeaveOneAdmin() throws Exception {
        var a = createUser(address(), "ADMIN", "ACTIVE");
        var b = createUser(address(), "ADMIN", "ACTIVE");
        var barrier = new CyclicBarrier(2);
        var executor = Executors.newFixedThreadPool(2);
        try {
            var tasks = new ArrayList<java.util.concurrent.Future<Object>>();
            for (var target : List.of(a, b)) {
                tasks.add(executor.submit(() -> {
                    barrier.await();
                    try {
                        management.update(a, target, null, UserStatus.DISABLED);
                        return "ok";
                    } catch (ApiError e) {
                        return e.status().value();
                    }
                }));
            }
            var results = new ArrayList<Object>();
            for (var task : tasks) {
                results.add(task.get());
            }
            assertThat(results).containsExactlyInAnyOrder("ok", 409);
        } finally {
            executor.shutdownNow();
        }
        assertThat(jdbc.queryForObject(
                        "select count(*) from users where role = 'ADMIN' and status = 'ACTIVE'", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void reactivateAccount() {
        var admin = openSession("ADMIN");
        var editor = openSession("EDITOR"); // s'est déjà connecté : derniere_activite renseignée
        admin.browser().patch("/api/admin/users/" + editor.id(), disable());

        var response = admin.browser().patch("/api/admin/users/" + editor.id(), "{\"status\":\"ACTIVE\"}");

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.body()).contains("\"status\":\"ACTIVE\"");
        assertThat(connect(browser(), editor.email()).status()).isEqualTo(200);
    }

    @Test
    void reactivatingNeverLoggedInAccountSetsItBackToInvited() {
        var admin = openSession("ADMIN");
        var neverLoggedIn = createUser(address(), "EDITOR", "DISABLED");

        var response = admin.browser().patch("/api/admin/users/" + neverLoggedIn, "{\"status\":\"ACTIVE\"}");

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.body()).contains("\"status\":\"INVITED\"");
    }

    @Test
    void reactivatingNonDisabledAccountGives409() {
        var admin = openSession("ADMIN");
        var invited = createUser(address(), "EDITOR", "INVITED");

        assertThat(admin.browser()
                        .patch("/api/admin/users/" + invited, "{\"status\":\"ACTIVE\"}")
                        .status())
                .isEqualTo(409);
    }

    @Test
    void emptyOrUnknownUpdateIsRejected() {
        var admin = openSession("ADMIN");
        var target = createUser(address(), "EDITOR", "ACTIVE");

        assertThat(admin.browser().patch("/api/admin/users/" + target, "{}").status())
                .isEqualTo(400);
        assertThat(admin.browser()
                        .patch("/api/admin/users/" + target, "{\"status\":\"INVITED\"}")
                        .status())
                .isEqualTo(400);
        assertThat(admin.browser()
                        .patch("/api/admin/users/" + UUID.randomUUID(), disable())
                        .status())
                .isEqualTo(404);
    }

    @Test
    void everySensitiveActionIsAudited() {
        var admin = openSession("ADMIN");
        var invited = address();
        admin.browser().post("/api/admin/users", invitation("Oumar Sow", invited, "EDITOR"));
        var id = jdbc.queryForObject("select id from users where email = ?", UUID.class, invited);

        admin.browser().post("/api/admin/users/" + id + "/invitation", "{}");
        admin.browser().patch("/api/admin/users/" + id, "{\"role\":\"ADMIN\"}");
        admin.browser().patch("/api/admin/users/" + id, disable());
        admin.browser().patch("/api/admin/users/" + id, "{\"status\":\"ACTIVE\"}");

        var actions = jdbc.queryForList(
                "select action from audit_log where user_id = ? and action <> 'LOGIN' order by id",
                String.class,
                admin.id());
        // FR-010 : invitation, renvoi, changement de rôle, désactivation, réactivation, tous attribués à l'acteur.
        assertThat(actions)
                .containsExactly(
                        "INVITATION", "INVITATION_RESENT", "ROLE_CHANGED", "ACCOUNT_DISABLED", "ACCOUNT_REACTIVATED");
        assertThat(jdbc.queryForObject("select count(*) from audit_log where label like '%@%'", Integer.class))
                .as("aucune adresse e-mail dans le journal")
                .isZero();
    }

    @Test
    void pendingInvitationDoesNotBecomeValidAgainAfterDisableAndReactivate() {
        var admin = openSession("ADMIN");
        var invited = address();
        admin.browser().post("/api/admin/users", invitation("Oumar Sow", invited, "EDITOR"));
        var id = jdbc.queryForObject("select id from users where email = ?", UUID.class, invited);
        var old = mailpit.token(mailpit.wait(invited, 1).get(0));

        admin.browser().patch("/api/admin/users/" + id, disable());
        var reactivation = admin.browser().patch("/api/admin/users/" + id, "{\"status\":\"ACTIVE\"}");

        // Jamais connecté : il redevient « Invité », mais l'ancien lien ne doit pas ressusciter.
        assertThat(reactivation.body()).contains("\"status\":\"INVITED\"");
        assertThat(browser().post("/api/auth/link/" + old, "{}").status()).isEqualTo(410);
        assertThat(jdbc.queryForObject("select count(*) from login_token where user_id = ?", Integer.class, id))
                .isZero();

        // L'administrateur renvoie une invitation : elle, fonctionne.
        admin.browser().post("/api/admin/users/" + id + "/invitation", "{}");
        var fresh = mailpit.token(mailpit.wait(invited, 2).get(0));
        assertThat(browser().post("/api/auth/link/" + fresh, "{}").status()).isEqualTo(200);
    }

    // --- SPEC 001.3 ---

    @Test
    void listFlagsExpiredInvitations() {
        var admin = openSession("ADMIN");
        var invited = address();
        admin.browser().post("/api/admin/users", invitation("Oumar Sow", invited, "EDITOR"));

        assertThat(admin.browser().get("/api/admin/users").body()).contains("\"invitationExpired\":false");
        jdbc.update("update login_token set expires_at = now() - interval '1 minute' where type = 'INVITATION'");

        var body = admin.browser().get("/api/admin/users").body();
        assertThat(body).contains("\"invitationExpired\":true");
        // Le compte reste « Invité » (clarification 2026-12-18).
        assertThat(jdbc.queryForObject("select status from users where email = ?", String.class, invited))
                .isEqualTo("INVITED");
    }

    @Test
    void adminClosesAllSessionsOfAnAccount() {
        var admin = openSession("ADMIN");
        var editor = openSession("EDITOR");
        assertThat(editor.browser().get("/api/auth/me").status()).isEqualTo(200);

        var response = admin.browser().call("DELETE", "/api/admin/users/" + editor.id() + "/sessions", "");

        assertThat(response.status()).isEqualTo(204);
        assertThat(editor.browser().get("/api/auth/me").status()).isEqualTo(401);
        assertThat(status(editor.id())).isEqualTo("ACTIVE");
        assertThat(jdbc.queryForObject(
                        "select count(*) from audit_log where action = 'SESSIONS_REVOKED' and user_id = ?",
                        Integer.class,
                        admin.id()))
                .isEqualTo(1);
        assertThat(admin.browser()
                        .call("DELETE", "/api/admin/users/" + UUID.randomUUID() + "/sessions", "")
                        .status())
                .isEqualTo(404);
    }

    @Test
    void treasurerCannotCloseSessions() {
        var treasurer = openSession("TREASURER");
        var editor = openSession("EDITOR");

        var response = treasurer.browser().call("DELETE", "/api/admin/users/" + editor.id() + "/sessions", "");

        assertThat(response.status()).isEqualTo(403);
        assertThat(editor.browser().get("/api/auth/me").status()).isEqualTo(200);
    }

    @Test
    void roleChangeClosesTheTargetSessions() {
        var admin = openSession("ADMIN");
        var editor = openSession("EDITOR");

        admin.browser().patch("/api/admin/users/" + editor.id(), "{\"role\":\"TREASURER\"}");

        assertThat(editor.browser().get("/api/auth/me").status()).isEqualTo(401);
    }

    @Test
    void adminWhoIsNotTheLastCanDisableThemself() {
        var admin = openSession("ADMIN");
        openSession("ADMIN");

        var response = admin.browser().patch("/api/admin/users/" + admin.id(), disable());

        assertThat(response.status()).isEqualTo(200);
        assertThat(admin.browser().get("/api/auth/me").status()).isEqualTo(401);
    }

    @Test
    void roleChangeRecordsNameAndBothRoles() {
        var admin = openSession("ADMIN").browser();
        var target = openSession("EDITOR").id();
        jdbc.update("update users set name = 'Aminata Diallo' where id = ?", target);

        admin.patch("/api/admin/users/" + target, "{\"role\":\"TREASURER\"}");
        admin.patch("/api/admin/users/" + target, disable());
        admin.patch("/api/admin/users/" + target, "{\"status\":\"ACTIVE\"}");
        admin.call("DELETE", "/api/admin/users/" + target + "/sessions", "");
        admin.post("/api/admin/users", invitation("Oumar Sow", address(), "EDITOR"));

        assertThat(journal("ROLE_CHANGED")).containsExactly("Aminata Diallo | : Éditeur → Trésorier");
        assertThat(journal("ACCOUNT_DISABLED")).containsExactly("Aminata Diallo | : Actif → Désactivé");
        assertThat(journal("ACCOUNT_REACTIVATED")).containsExactly("Aminata Diallo | : Désactivé → Actif");
        assertThat(journal("SESSIONS_REVOKED")).containsExactly("Aminata Diallo");
        assertThat(journal("INVITATION")).containsExactly("Oumar Sow (Éditeur)");
    }

    @Test
    void renamingOneselfRecordsBothNames() {
        var editor = openSession("EDITOR").browser();
        editor.patch("/api/auth/me", "{\"name\":\"Fatoumata N.\"}");
        assertThat(journal("ACCOUNT_RENAMED")).containsExactly("Nom | : Membre de test → Fatoumata N.");
    }
}
