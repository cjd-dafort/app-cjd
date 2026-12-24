package mr.cjd.site.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** SPEC 011.1, US3 : export CSV des activités filtrées, inscrit au journal. */
class AuditLogExportTests extends JournalIntegrationTest {

    private static List<String> lines(TestHttpClient browser, String query) {
        var reply = browser.getBytes(BASE + "/export.csv" + query);
        assertThat(reply.status()).isEqualTo(200);
        assertThat(reply.header("Content-Type")).startsWith("text/csv");
        assertThat(reply.header("Content-Disposition"))
                .matches("attachment; filename=\"journal-activite-\\d{4}-\\d{2}-\\d{2}\\.csv\"");
        var text = new String(reply.bytes(), StandardCharsets.UTF_8);
        assertThat(text).startsWith("\ufeffDate et heure;Personne;Action;Détail;Domaine\r\n");
        return text.lines().skip(1).toList();
    }

    @Test
    @DisplayName("Toutes les pages, avec les mêmes filtres que l'écran, colonnes du contrat")
    void exportsEveryFilteredRow() {
        var admin = admin();
        var oumar = person("Oumar Sow", "ACTIVE");
        for (int i = 0; i < 120; i++) {
            insert(
                    oumar,
                    "cash.account.created",
                    "Compte " + i,
                    null,
                    at(2026, 12, 1, 9, 0).plusSeconds(i));
        }
        insert(oumar, "card.issued", "CJD-0009");

        var rows = lines(admin, "?domain=CASH&from=2026-12-01&to=2026-12-01");

        assertThat(rows).hasSize(120);
        assertThat(rows.getFirst())
                .isEqualTo("2026-12-01 09:01:59;Oumar Sow;a créé un compte de caisse;Compte 119;Caisse");
        assertThat(rows)
                .hasSize(read(admin, "?domain=CASH&from=2026-12-01&to=2026-12-01")
                        .get("total")
                        .asInt());
    }

    @Test
    @DisplayName("L'export est inscrit avec lignes, domaine et période, mais absent de son propre fichier")
    void exportIsLoggedButNotInItsOwnFile() {
        var admin = admin();
        insert(null, "cash.account.created", "Caisse", null, at(2026, 12, 1, 9, 0));

        var rows = lines(admin, "?domain=CASH&from=2026-11-24&to=2026-12-24");
        assertThat(rows).hasSize(1).noneMatch(r -> r.contains("exporté"));
        lines(admin, "");

        assertThat(journal("audit-log.exported"))
                .containsExactly(
                        "1 ligne · Caisse · du 24 nov. 2026 au 24 déc. 2026",
                        "2 lignes · tous les domaines · toute la période");
        var first = read(admin, "").get("items").get(0);
        assertThat(first.get("actionLabel").asString()).isEqualTo("a exporté le journal d’activité");
        assertThat(first.get("domain").asString()).isEqualTo("REPORTS");
        assertThat(first.get("actorName").asString()).isEqualTo("Membre de test");
    }

    @Test
    @DisplayName("Le texte recherché n'est jamais inscrit")
    void searchTextIsNeverLogged() {
        var admin = admin();
        lines(admin, "?q=" + URLEncoder.encode("Nom Confidentiel", StandardCharsets.UTF_8));
        assertThat(journal("audit-log.exported"))
                .containsExactly("0 ligne · tous les domaines · toute la période · avec recherche");
        assertThat(jdbc.queryForObject("select audit_log::text from audit_log", String.class))
                .doesNotContainIgnoringCase("confidentiel");
    }

    @Test
    @DisplayName("Arabe isolé dans le bon sens, accents conservés, formule neutralisée")
    void keepsArabicAndNeutralizesFormulas() {
        var admin = admin();
        insert(
                null,
                "cash.category.updated",
                "Transport",
                "[{\"field\":\"nom arabe\",\"from\":\"نقل\",\"to\":\"النقل\",\"masked\":false},"
                        + "{\"field\":\"statut\",\"from\":null,\"to\":\"active\",\"masked\":false},"
                        + "{\"field\":\"photo\",\"from\":null,\"to\":null,\"masked\":true}]",
                at(2026, 12, 2, 9, 0));
        insert(null, "cash.category.created", "=1+1", null, at(2026, 12, 1, 9, 0));
        insert(null, "action.published", "Fête,=1+1", null, at(2026, 11, 1, 9, 0));
        insert(
                null,
                "ROLE_CHANGED",
                "Aminata Diallo",
                "[{\"field\":null,\"from\":\"Éditeur\",\"to\":\"Trésorier\",\"masked\":false}]",
                at(2026, 11, 30, 9, 0));

        var rows = lines(admin, "");

        assertThat(rows.get(0))
                .contains("\"Transport · nom arabe : \u2068نقل\u2069 → \u2068النقل\u2069 ; statut : (vide) → active"
                        + " ; photo : modifié\"");
        assertThat(rows.get(1)).contains(";'=1+1;");
        assertThat(rows.get(3)).contains(";\"Fête,=1+1\";");
        assertThat(rows.get(2)).contains(";a changé un rôle;Aminata Diallo : Éditeur → Trésorier;Utilisateurs");
    }
}
