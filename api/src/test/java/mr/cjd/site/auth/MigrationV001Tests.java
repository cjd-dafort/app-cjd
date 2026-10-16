package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

/** La migration s'applique sur base vide (Flyway au démarrage) et ses contraintes tiennent. */
class MigrationV001Tests extends AuthIntegrationTest {

    @Test
    void migrationCreatesSpecTables() {
        var tables = jdbc.queryForList(
                "select table_name from information_schema.tables where table_schema = 'public'", String.class);
        assertThat(tables).contains("users", "login_token", "audit_log", "spring_session", "spring_session_attributes");
    }

    @Test
    void nonNormalizedEmailIsRejected() {
        assertThatThrownBy(() -> createUser("Membre@Exemple.test", "EDITOR", "ACTIVE"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> createUser(" membre@exemple.test", "EDITOR", "ACTIVE"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void unknownRoleOrStatusIsRejected() {
        assertThatThrownBy(() -> createUser(address(), "SUPERVISEUR", "ACTIVE"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> createUser(address(), "ADMIN", "SUSPENDU"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void emailIsUnique() {
        var email = address();
        createUser(email, "EDITOR", "ACTIVE");
        assertThatThrownBy(() -> createUser(email, "ADMIN", "ACTIVE"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void unknownTokenTypeIsRejected() {
        var id = createUser(address(), "EDITOR", "ACTIVE");
        assertThatThrownBy(() -> jdbc.update(
                        "insert into login_token (id, user_id, token_hash, type, expires_at, created_at)"
                                + " values (?, ?, ?, 'OTHER', now(), now())",
                        UUID.randomUUID(),
                        id,
                        new byte[] {1, 2, 3}))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
