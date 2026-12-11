package mr.cjd.site.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.UUID;
import mr.cjd.site.auth.AuthIntegrationTest;
import mr.cjd.site.dashboard.infra.AuditLogQueries;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Journal d'activité complet (SPEC 011, FR-003) : réservé à l'administrateur, filtres, conservation. */
class AuditLogTests extends AuthIntegrationTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final ZoneId ZONE = ZoneId.of("Africa/Nouakchott");

    @Autowired
    private AuditLogQueries queries;

    private void entry(UUID user, String type, String label, Instant at) {
        jdbc.update(
                "insert into audit_log (user_id, action, content_type, content_id, label, created_at)"
                        + " values (?, 'x', ?, '1', ?, ?)",
                user,
                type,
                label,
                Timestamp.from(at));
    }

    private static Instant day(int year, int month, int day) {
        return ZonedDateTime.of(year, month, day, 12, 0, 0, 0, ZONE).toInstant();
    }

    @Test
    @DisplayName("401 sans session ; 403 pour un éditeur et un trésorier")
    void reservedToAdmin() {
        assertThat(browser().get("/api/admin/audit-log").status()).isEqualTo(401);
        assertThat(browser().get("/api/admin/audit-log/authors").status()).isEqualTo(401);
        for (var role : new String[] {"EDITOR", "TREASURER"}) {
            var session = openSession(role).browser();
            assertThat(session.get("/api/admin/audit-log").status()).as(role).isEqualTo(403);
            assertThat(session.get("/api/admin/audit-log/authors").status())
                    .as(role)
                    .isEqualTo(403);
        }
    }

    @Test
    @DisplayName("Filtres par période (jours inclus) et par auteur, du plus récent au plus ancien")
    void filtersByPeriodAndAuthor() throws Exception {
        var admin = openSession("ADMIN");
        var other = createUser(address(), "EDITOR", "ACTIVE");
        jdbc.update("update users set name = 'Fatoumata N.' where id = ?", other);
        jdbc.update("delete from audit_log");
        entry(other, "NEWS", "Avant", day(2026, 9, 30));
        entry(other, "NEWS", "Premier", day(2026, 10, 1));
        entry(admin.id(), "ACTION", "Milieu", day(2026, 10, 15));
        entry(other, "NEWS", "Dernier", day(2026, 10, 31));
        entry(other, "NEWS", "Après", day(2026, 11, 1));

        var page = JSON.readTree(admin.browser()
                .get("/api/admin/audit-log?from=2026-10-01&to=2026-10-31&userId=" + other)
                .body());

        assertThat(page.get("total").asLong()).isEqualTo(2);
        assertThat(page.get("items").get(0).get("label").asString()).isEqualTo("Dernier");
        assertThat(page.get("items").get(1).get("label").asString()).isEqualTo("Premier");
        assertThat(page.get("items").get(0).get("actorName").asString()).isEqualTo("Fatoumata N.");

        JsonNode authors = JSON.readTree(
                admin.browser().get("/api/admin/audit-log/authors").body());
        assertThat(authors.toString()).contains("Fatoumata N.").doesNotContain("@");
    }

    @Test
    @DisplayName("Pagination bornée et période incohérente refusée")
    void paginationAndInvalidPeriod() throws Exception {
        var admin = openSession("ADMIN");
        jdbc.update("delete from audit_log");
        for (int i = 0; i < 5; i++) {
            entry(admin.id(), "NEWS", "E" + i, day(2026, 10, 1 + i));
        }

        var page = JSON.readTree(
                admin.browser().get("/api/admin/audit-log?page=1&size=2").body());
        assertThat(page.get("items")).hasSize(2);
        assertThat(page.get("items").get(0).get("label").asString()).isEqualTo("E2");
        assertThat(page.get("total").asLong()).isEqualTo(5);

        assertThat(admin.browser()
                        .get("/api/admin/audit-log?from=2026-10-05&to=2026-10-01")
                        .status())
                .isEqualTo(400);
    }

    @Test
    @DisplayName("Conservation : 24 mois hors finance, finance gardée jusqu'à 10 ans")
    void retentionKeepsFinanceLonger() {
        var user = createUser(address(), "ADMIN", "ACTIVE");
        jdbc.update("delete from audit_log");
        var now = day(2026, 12, 11);
        entry(user, "NEWS", "Récent", day(2025, 6, 1));
        entry(user, "NEWS", "Ancien", day(2024, 11, 1));
        entry(user, "CASH_TRANSACTION", "Caisse ancienne", day(2020, 1, 1));
        entry(user, "DUE_EXPORT", "Export ancien", day(2021, 1, 1));
        entry(user, "MEMBER", "Membre très ancien", day(2016, 1, 1));

        int deleted = queries.purge(
                now.atZone(ZONE).minusMonths(24).toInstant(),
                now.atZone(ZONE).minusYears(10).toInstant());

        assertThat(deleted).isEqualTo(2);
        assertThat(jdbc.queryForList("select label from audit_log order by created_at", String.class))
                .containsExactly("Caisse ancienne", "Export ancien", "Récent");
    }
}
