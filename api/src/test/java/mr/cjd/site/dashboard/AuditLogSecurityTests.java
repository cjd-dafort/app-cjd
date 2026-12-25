package mr.cjd.site.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** SPEC 011.1, FR-001 et FR-008 : journal réservé à l'administrateur, en lecture seule. */
class AuditLogSecurityTests extends AuthIntegrationTest {

    private static final String BASE = "/api/admin/audit-log";

    @ParameterizedTest
    @ValueSource(strings = {"", "/authors", "/filters", "/export.csv"})
    @DisplayName("401 sans session ; 403 pour un éditeur et un trésorier ; 200 pour un administrateur")
    void everyRouteIsReservedToAdmin(String path) {
        assertThat(browser().get(BASE + path).status()).isEqualTo(401);
        for (var role : new String[] {"EDITOR", "TREASURER"}) {
            assertThat(openSession(role).browser().get(BASE + path).status())
                    .as(role)
                    .isEqualTo(403);
        }
        assertThat(journal("audit-log.exported"))
                .as("un export refusé n'inscrit rien")
                .isEmpty();
        assertThat(openSession("ADMIN").browser().get(BASE + path).status()).isEqualTo(200);
    }

    @ParameterizedTest
    @ValueSource(strings = {"POST", "PUT", "PATCH", "DELETE"})
    @DisplayName("Aucune route d'écriture, même pour un administrateur")
    void journalCannotBeChanged(String method) {
        var admin = openSession("ADMIN").browser();
        var id = jdbc.queryForObject("select max(id) from audit_log", Long.class);
        assertThat(admin.call(method, BASE, "{}").status()).isEqualTo(405);
        assertThat(admin.call(method, BASE + "/" + id, "{}").status()).isIn(404, 405);
        assertThat(jdbc.queryForObject("select count(*) from audit_log where id = ?", Integer.class, id))
                .isEqualTo(1);
    }

    @Test
    @DisplayName("Un trésorier ne voit pas l'export du journal dans son fil")
    void exportStaysOutOfOtherFeeds() {
        openSession("ADMIN").browser().get(BASE + "/export.csv");
        assertThat(openSession("TREASURER")
                        .browser()
                        .get("/api/admin/dashboard")
                        .body())
                .doesNotContain("exporté");
        assertThat(openSession("EDITOR").browser().get("/api/admin/dashboard").body())
                .doesNotContain("exporté");
    }
}
