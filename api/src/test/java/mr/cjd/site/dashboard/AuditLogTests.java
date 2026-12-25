package mr.cjd.site.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.util.UUID;
import mr.cjd.site.dashboard.infra.AuditLogQueries;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

/** Journal d'activité complet (SPEC 011, FR-003) : réservé à l'administrateur, filtres, conservation. */
class AuditLogTests extends JournalIntegrationTest {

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

    @Test
    @DisplayName("US1-1 : du plus récent au plus ancien, avec personne, action, détail, changements et domaine")
    void listsNewestFirstWithActionDetailAndDomain() {
        var admin = admin();
        var fatoumata = person("Fatoumata N.", "ACTIVE");
        insert(fatoumata, "cash.account.created", "Caisse", null, at(2026, 12, 1, 9, 0));
        insert(
                fatoumata,
                "ROLE_CHANGED",
                "Aminata Diallo",
                "[{\"field\":null,\"from\":\"Éditeur\",\"to\":\"Trésorier\",\"masked\":false}]",
                at(2026, 12, 2, 9, 0));

        var items = read(admin, "").get("items");

        var first = items.get(0);
        assertThat(first.get("id").asLong()).isPositive();
        assertThat(first.get("actorName").asString()).isEqualTo("Fatoumata N.");
        assertThat(first.get("actionLabel").asString()).isEqualTo("a changé un rôle");
        assertThat(first.get("detail").asString()).isEqualTo("Aminata Diallo");
        assertThat(first.get("domain").asString()).isEqualTo("USERS");
        assertThat(first.get("domainLabel").asString()).isEqualTo("Utilisateurs");
        assertThat(first.get("label").asString()).isEqualTo("Phrase du fil");
        assertThat(first.get("at").asString()).isEqualTo("2026-12-02T09:00:00Z");
        var change = first.get("changes").get(0);
        assertThat(change.get("field").isNull()).isTrue();
        assertThat(change.get("from").asString()).isEqualTo("Éditeur");
        assertThat(change.get("to").asString()).isEqualTo("Trésorier");
        assertThat(change.get("masked").asBoolean()).isFalse();
        assertThat(items.get(1).get("detail").asString()).isEqualTo("Caisse");
        assertThat(items.get(1).get("changes")).isEmpty();
    }

    @Test
    @DisplayName("FR-008 : une ancienne activité garde son libellé comme détail ; un code inconnu est en « Autre »")
    void oldAndUnknownActivitiesStayReadable() {
        var admin = admin();
        entry(null, "USER", "Rôle changé en TREASURER", day(2026, 9, 1));

        var item = read(admin, "").get("items").get(0);

        assertThat(item.get("detail").asString()).isEqualTo("Rôle changé en TREASURER");
        assertThat(item.get("actionLabel").asString()).isEqualTo("a effectué une action");
        assertThat(item.get("domainLabel").asString()).isEqualTo("Autre");
        assertThat(item.get("actorName").asString()).isEqualTo("Publication automatique");
    }

    @Test
    @DisplayName("US2-2 : personne (compte désactivé compris), domaine, « Autre » et activités automatiques")
    void filtersByAuthorDomainAndPeriod() {
        var admin = admin();
        var disabled = person("Ancien Éditeur", "DISABLED");
        insert(disabled, "news.saved", "Contenu");
        insert(disabled, "cash.account.created", "Caisse");
        insert(null, "media.cleaned", "photo.jpg");
        insert(null, "module.futur", "Inconnu");

        assertThat(details(read(admin, "?userId=" + disabled))).containsExactlyInAnyOrder("Contenu", "Caisse");
        assertThat(details(read(admin, "?domain=CONTENT"))).containsExactlyInAnyOrder("Contenu", "photo.jpg");
        assertThat(details(read(admin, "?domain=OTHER"))).containsExactly("Inconnu");
        assertThat(details(read(admin, "?automatic=true"))).containsExactlyInAnyOrder("photo.jpg", "Inconnu");
        assertThat(details(read(admin, "?automatic=true&domain=CONTENT"))).containsExactly("photo.jpg");

        var filters = read(admin, "/filters");
        assertThat(filters.get("authors").toString()).contains("Ancien Éditeur").doesNotContain("@");
        assertThat(filters.get("automatic").asBoolean()).isTrue();
        assertThat(filters.get("domains")).hasSize(10);
        assertThat(filters.get("domains").get(0).get("label").asString()).isEqualTo("Contenu");
        assertThat(filters.get("retention").get("generalMonths").asInt()).isEqualTo(24);
        assertThat(filters.get("retention").get("financeMonths").asInt()).isEqualTo(120);
    }

    @Test
    @DisplayName("Jours inclus, à l'heure de Nouakchott")
    void daysAreInclusive() {
        var admin = admin();
        insert(null, "x", "Veille", null, at(2026, 9, 30, 23, 59));
        insert(null, "x", "Début", null, at(2026, 10, 1, 0, 0));
        insert(null, "x", "Fin", null, at(2026, 10, 2, 23, 59));
        insert(null, "x", "Lendemain", null, at(2026, 10, 3, 0, 0));
        assertThat(details(read(admin, "?from=2026-10-01&to=2026-10-02"))).containsExactly("Fin", "Début");
    }

    @Test
    @DisplayName("400, avec un message français, pour un filtre incohérent")
    void refusesInvalidFilters() {
        var admin = admin();
        for (var query : new String[] {
            "?from=2026-10-05&to=2026-10-01",
            "?automatic=true&userId=" + UUID.randomUUID(),
            "?domain=INCONNU",
            "?to=%2B999999999-12-31",
            "?from=1899-12-31",
            "?q=" + "a".repeat(101)
        }) {
            assertThat(admin.get(BASE + query).status()).as(query).isEqualTo(400);
            assertThat(admin.get(BASE + "/export.csv" + query).status())
                    .as(query)
                    .isEqualTo(400);
        }
        assertThat(admin.get(BASE + "?q=%00").status())
                .as("caractère nul ignoré")
                .isEqualTo(200);
        assertThat(admin.get(BASE + "?domain=INCONNU").body()).contains("Ce domaine d'activité n'existe pas.");
        assertThat(journal("audit-log.exported")).isEmpty();
    }
}
