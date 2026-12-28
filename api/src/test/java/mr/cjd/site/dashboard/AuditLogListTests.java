package mr.cjd.site.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** SPEC 030, US3 : onglets, tri, sélection et exports Excel et PDF du journal. */
class AuditLogListTests extends JournalIntegrationTest {

    private void seed() {
        var oumar = person("Oumar Sow", "ACTIVE");
        var awa = person("Awa Ba", "ACTIVE");
        insert(oumar, "cash.account.created", "Espèces", null, at(2026, 12, 1, 9, 0));
        insert(awa, "card.issued", "CJD-0009", null, at(2026, 12, 2, 9, 0));
        insert(awa, "news.published", "Rentrée", null, at(2026, 12, 3, 9, 0));
    }

    @Test
    @DisplayName("Onglets : domaines regroupés et comptes avec les filtres de l'écran")
    void tabsGroupDomains() {
        var admin = admin();
        seed();

        var finance = read(admin, "?tab=FINANCE");

        assertThat(details(finance)).containsExactly("CJD-0009", "Espèces");
        assertThat(finance.get("total").asInt()).isEqualTo(2);
        assertThat(finance.get("tabs").get("ALL").asInt()).isEqualTo(3);
        assertThat(finance.get("tabs").get("FINANCE").asInt()).isEqualTo(2);
        assertThat(finance.get("tabs").get("CONTENT").asInt()).isEqualTo(1);
        assertThat(finance.get("tabs").get("ACCOUNTS").asInt()).isZero();
    }

    @Test
    @DisplayName("Tri par date ou par personne, dans les deux sens ; tri inconnu refusé")
    void sorts() {
        var admin = admin();
        seed();

        assertThat(details(read(admin, "?sort=at&direction=asc"))).containsExactly("Espèces", "CJD-0009", "Rentrée");
        assertThat(details(read(admin, "?sort=actor&direction=asc"))).containsExactly("CJD-0009", "Rentrée", "Espèces");
        assertThat(admin.get(BASE + "?sort=mot-de-passe").status()).isEqualTo(400);
    }

    @Test
    @DisplayName("Tous les identifiants du résultat, pour la sélection")
    void listsIds() {
        var admin = admin();
        seed();

        assertThat(read(admin, "/ids?tab=CONTENT").get("ids")).hasSize(1);
        assertThat(read(admin, "/ids").get("ids")).hasSize(3);
    }

    @Test
    @DisplayName("Export Excel et PDF de la sélection, inscrit au journal")
    void exportsSelection() {
        var admin = admin();
        seed();
        var ids = new ArrayList<Long>();
        read(admin, "/ids?tab=FINANCE").get("ids").forEach(id -> ids.add(id.asLong()));
        var body = "{\"filter\":{\"tab\":\"ALL\"},\"ids\":" + ids + "}";

        var excel = admin.post(BASE + "/export.xlsx", body);
        var pdf = admin.post(BASE + "/export.pdf", body);

        assertThat(excel.status()).isEqualTo(200);
        assertThat(excel.header("Content-Disposition")).contains("journal-activite-", ".xlsx");
        assertThat(pdf.status()).isEqualTo(200);
        assertThat(journal("audit-log.exported"))
                .containsExactlyInAnyOrderElementsOf(List.of(
                        "Excel · 2 lignes · tous les domaines · toute la période",
                        "PDF · 2 lignes · tous les domaines · toute la période"));
        assertThat(admin.post(BASE + "/export.xlsx", "{\"ids\":[]}").status()).isEqualTo(422);
    }

    @Test
    @DisplayName("Export sans jeton CSRF refusé")
    void exportRequiresCsrf() {
        var admin = admin();
        seed();

        assertThat(admin.postWithoutCsrf(BASE + "/export.xlsx", "{}").status()).isEqualTo(403);
    }

    @Test
    @DisplayName("Les identifiants suivent le tri de l'écran")
    void idsFollowTheSort() {
        var admin = admin();
        seed();

        var newest = read(admin, "/ids").get("ids");
        var oldest = read(admin, "/ids?sort=at&direction=asc").get("ids");

        assertThat(oldest.get(0).asLong()).isEqualTo(newest.get(2).asLong());
    }

    @Test
    @DisplayName("401 sans session, 403 pour un éditeur et un trésorier")
    void reservedToAdmin() {
        for (var path : List.of("/export.xlsx", "/export.pdf")) {
            assertThat(browser().post(BASE + path, "{}").status()).isEqualTo(401);
            assertThat(openSession("EDITOR").browser().post(BASE + path, "{}").status())
                    .isEqualTo(403);
        }
        assertThat(browser().get(BASE + "/ids").status()).isEqualTo(401);
        assertThat(openSession("TREASURER").browser().get(BASE + "/ids").status())
                .isEqualTo(403);
    }
}
