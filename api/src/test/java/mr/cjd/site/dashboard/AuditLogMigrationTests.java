package mr.cjd.site.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** Migration V011_1 (SPEC 011.1) : lignes antérieures et version précédente de l'API. */
class AuditLogMigrationTests extends AuthIntegrationTest {

    @Test
    @DisplayName("Une insertion qui ignore les nouvelles colonnes réussit et reste cherchable par son libellé")
    void previousApiStillWrites() {
        jdbc.update("insert into audit_log (user_id, action, content_type, content_id, label, created_at)"
                + " values (null, 'ROLE_CHANGED', 'USER', '1', 'Rôle changé en TREASURER', now())");

        var row = jdbc.queryForMap("select label, detail, changes, search_text from audit_log");
        assertThat(row.get("label")).isEqualTo("Rôle changé en TREASURER");
        assertThat(row.get("detail")).isNull();
        assertThat(row.get("changes")).isNull();
        assertThat(row.get("search_text")).isEqualTo("role change en treasurer");
    }

    @Test
    @DisplayName("Repli SQL : casse, accents, voyelles arabes, apostrophe et espaces des nombres")
    void foldsText() {
        assertThat(fold("8 500 MRU")).isEqualTo("8500 mru");
        assertThat(fold("ÉLÈVE")).isEqualTo("eleve");
        assertThat(fold("النَّقل")).isEqualTo("النقل");
        assertThat(fold("l’année")).isEqualTo("l'annee");
        assertThat(fold(null)).isEmpty();
    }

    @Test
    @DisplayName("Avec un détail, le libellé n'est plus cherché ; les changements le sont")
    void searchTextUsesDetailAndChanges() {
        jdbc.update("insert into audit_log (action, content_type, content_id, label, detail, changes, created_at)"
                + " values ('x', 'X', '1', 'Phrase du fil', 'Taxi des enseignants',"
                + " '[{\"field\":\"catégorie\",\"from\":\"Autres\",\"to\":\"Transport\",\"masked\":false}]', now())");
        assertThat(jdbc.queryForObject("select search_text from audit_log", String.class))
                .isEqualTo("taxi des enseignants categorie autres transport");
    }

    private String fold(String value) {
        return jdbc.queryForObject("select audit_fold(?)", String.class, value);
    }
}
