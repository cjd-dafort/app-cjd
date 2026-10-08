package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

/** La migration s'applique sur base vide (Flyway au démarrage) et ses contraintes tiennent. */
class MigrationV001Tests extends AuthIntegrationTest {

    @Test
    void laMigrationCreeLesTablesDeLaSpec() {
        var tables = jdbc.queryForList(
                "select table_name from information_schema.tables where table_schema = 'public'", String.class);
        assertThat(tables)
                .contains("utilisateur", "jeton_connexion", "journal", "spring_session", "spring_session_attributes");
    }

    @Test
    void unEmailNonNormaliseEstRefuse() {
        assertThatThrownBy(() -> creerUtilisateur("Membre@Exemple.test", "EDITEUR", "ACTIF"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> creerUtilisateur(" membre@exemple.test", "EDITEUR", "ACTIF"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void unRoleOuUnStatutInconnuEstRefuse() {
        assertThatThrownBy(() -> creerUtilisateur(adresse(), "SUPERVISEUR", "ACTIF"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> creerUtilisateur(adresse(), "ADMIN", "SUSPENDU"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void unEmailEstUnique() {
        var email = adresse();
        creerUtilisateur(email, "EDITEUR", "ACTIF");
        assertThatThrownBy(() -> creerUtilisateur(email, "ADMIN", "ACTIF"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void unTypeDeJetonInconnuEstRefuse() {
        var id = creerUtilisateur(adresse(), "EDITEUR", "ACTIF");
        assertThatThrownBy(() -> jdbc.update(
                        "insert into jeton_connexion (id, utilisateur_id, jeton_hash, type, expire_le, created_at)"
                                + " values (?, ?, ?, 'AUTRE', now(), now())",
                        UUID.randomUUID(),
                        id,
                        new byte[] {1, 2, 3}))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
