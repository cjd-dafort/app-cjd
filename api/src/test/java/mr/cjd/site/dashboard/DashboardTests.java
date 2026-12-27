package mr.cjd.site.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.content.NewsIntegrationTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** Tableau de bord (SPEC 011) : liste « À faire », filtrage par rôle, fil d'activité, sections du bureau. */
class DashboardTests extends NewsIntegrationTest {

    private static final String DASHBOARD = "/api/admin/dashboard";

    private JsonNode dashboard(TestHttpClient browser) {
        var response = browser.get(DASHBOARD);
        expected(response, HttpStatus.OK);
        return json(response);
    }

    private static List<String> types(JsonNode dashboard) {
        var types = new ArrayList<String>();
        dashboard.get("todo").forEach(item -> types.add(item.get("type").asString()));
        return types;
    }

    private static int total(JsonNode dashboard) {
        int total = 0;
        for (var item : dashboard.get("todo")) {
            total += item.get("count").asInt();
        }
        return total;
    }

    private void newMessages(int count) {
        for (int i = 0; i < count; i++) {
            var id = UUID.randomUUID();
            jdbc.update(
                    "insert into message (id, name, contact, contact_type, profile, text, language, status,"
                            + " received_at, copy_status, copy_attempts, search_text)"
                            + " values (?, ?, '+22212345678', 'PHONE', 'DONOR', ?, 'FR', 'NEW', ?, 'SENT', 1, ?)",
                    id,
                    "Parent " + i,
                    "Question numéro " + i,
                    Timestamp.from(Instant.now().minus(i, ChronoUnit.MINUTES)),
                    "parent " + i);
        }
    }

    /** Actualité publiée, puis traduction arabe du résumé retirée en base : publiée avec AR incomplet. */
    private UUID publishedWithoutArabic(TestHttpClient browser, String title) {
        var id = createAndPublish(browser, publishable(title));
        jdbc.update("update news set summary_ar = null where id = ?", id);
        return id;
    }

    @Test
    @DisplayName("Scénario 1 : 3 messages nouveaux et 1 traduction manquante → 4 choses à faire")
    void countsNewMessagesAndMissingTranslation() {
        // Éditeur : l'administrateur verrait aussi les paramètres obligatoires, vides dans la base de test.
        var editor = openSession("EDITOR").browser();
        newMessages(3);
        var news = publishedWithoutArabic(editor, "Rentrée scolaire");

        var result = dashboard(editor);

        assertThat(types(result)).containsExactly("NEW_MESSAGES", "MISSING_ARABIC");
        assertThat(total(result)).isEqualTo(4);
        var translation = result.get("todo").get(1);
        assertThat(translation.get("kind").asString()).isEqualTo("NEWS");
        assertThat(translation.get("itemId").asString()).isEqualTo(news.toString());
        assertThat(translation.get("titles").get(0).asString()).isEqualTo("Rentrée scolaire");
    }

    @Test
    @DisplayName("Un élément disparaît dès que sa cause est traitée")
    void itemDisappearsOnceHandled() {
        var admin = openSession("ADMIN").browser();
        newMessages(1);
        assertThat(types(dashboard(admin))).contains("NEW_MESSAGES");

        jdbc.update("update message set status = 'READ'");

        assertThat(types(dashboard(admin))).doesNotContain("NEW_MESSAGES");
    }

    @Test
    @DisplayName("Scénario 4 : rien à faire → liste vide")
    void emptyWhenNothingToDo() {
        var editor = openSession("EDITOR").browser();

        var result = dashboard(editor);

        assertThat(result.get("todo").isEmpty()).isTrue();
    }

    @Test
    @DisplayName("Brouillons : un élément par sorte de contenu ; une actualité programmée n'en est pas un")
    void draftsAreGroupedByKind() {
        var editor = openSession("EDITOR").browser();
        createId(editor, draftInput("Actualité de rentrée"));
        createId(editor, draftInput("Deuxième brouillon"));
        var scheduled = createId(editor, publishable("Programmée"));
        expected(
                schedule(
                        editor,
                        scheduled,
                        Instant.now().plus(3, ChronoUnit.DAYS).toString()),
                HttpStatus.OK);

        var drafts = new ArrayList<JsonNode>();
        dashboard(editor).get("todo").forEach(item -> {
            if (item.get("type").asString().equals("DRAFTS")) {
                drafts.add(item);
            }
        });

        assertThat(drafts).hasSize(1);
        assertThat(drafts.getFirst().get("kind").asString()).isEqualTo("NEWS");
        assertThat(drafts.getFirst().get("count").asInt()).isEqualTo(2);
        assertThat(drafts.getFirst().has("itemId")).isFalse();
    }

    @Test
    @DisplayName("Scénario 2 : l'éditeur ne voit ni les paramètres, ni le constat, ni la finance")
    void editorSeesNoAdminNorFinanceItems() {
        var editor = openSession("EDITOR").browser();
        var admin = openSession("ADMIN").browser();
        // Paramètres obligatoires vides après la remise à zéro : l'administrateur les voit.
        assertThat(types(dashboard(admin))).contains("SETTINGS_TO_COMPLETE");

        var result = dashboard(editor);

        assertThat(types(result))
                .doesNotContain(
                        "SETTINGS_TO_COMPLETE",
                        "FIGURES_TO_CONFIRM",
                        "EXPENSES_TO_VALIDATE",
                        "REJECTED_EXPENSES",
                        "LATE_DUES");
        assertThat(result.has("accounts")).isFalse();
        assertThat(result.get("tiles").has("actions")).isTrue();
        assertThat(result.get("tiles").has("available")).isFalse();
        assertThat(result.get("tiles").has("dues")).isFalse();
        assertThat(result.get("tiles").has("members")).isFalse();
    }

    @Test
    @DisplayName("Scénario 3 : le trésorier ne voit que la finance, ni actions ni messages")
    void treasurerSeesFinanceOnly() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        newMessages(2);
        publishedWithoutArabic(admin, "Sans arabe");
        createId(admin, draftInput("Brouillon"));

        var result = dashboard(treasurer);

        assertThat(types(result)).doesNotContain("NEW_MESSAGES", "MISSING_ARABIC", "DRAFTS", "SETTINGS_TO_COMPLETE");
        assertThat(result.get("tiles").has("actions")).isFalse();
        assertThat(result.get("tiles").has("members")).isTrue();
        assertThat(result.has("accounts")).isTrue();
        assertThat(result.toString()).doesNotContain("Parent ", "Sans arabe");
    }

    @Test
    @DisplayName("Administrateur : paramètres à renseigner avec leurs libellés ; accroche modifiée non publiée")
    void adminSeesSettingsAndHeroDraft() {
        var admin = openSession("ADMIN").browser();
        var editor = openSession("EDITOR").browser();
        // Accroche touchée mais jamais publiée : brouillon réservé à l'administrateur.
        jdbc.update("update hero set title_fr = 'Brouillon', updated_at = now() where id = 1");

        var todo = dashboard(admin).get("todo");
        JsonNode settings = null;
        JsonNode hero = null;
        for (var item : todo) {
            if (item.get("type").asString().equals("SETTINGS_TO_COMPLETE")) {
                settings = item;
            }
            if (item.get("type").asString().equals("DRAFTS")
                    && item.get("kind").asString().equals("HERO")) {
                hero = item;
            }
        }

        assertThat(settings).isNotNull();
        assertThat(settings.get("count").asInt()).isPositive();
        assertThat(settings.get("titles").size()).isBetween(1, 3);
        assertThat(hero).isNotNull();
        assertThat(hero.has("itemId")).isFalse();
        assertThat(dashboard(editor).toString()).doesNotContain("\"HERO\"");
    }

    @Test
    @DisplayName("401 sans session")
    void requiresSession() {
        assertThat(browser().get(DASHBOARD).status()).isEqualTo(401);
    }

    @Test
    @DisplayName("US2 : les 10 dernières activités, de la plus récente à la plus ancienne, sans les connexions")
    void lastTenActivitiesMostRecentFirst() {
        var admin = openSession("ADMIN");
        jdbc.update("update users set name = 'Dialla Camara' where id = ?", admin.id());
        var start = Instant.now().minus(1, ChronoUnit.DAYS);
        for (int i = 0; i < 12; i++) {
            jdbc.update(
                    "insert into audit_log (user_id, action, content_type, content_id, label, created_at)"
                            + " values (?, 'news.published', 'NEWS', '1', ?, ?)",
                    admin.id(),
                    "Actualité « N" + i + " » : publiée",
                    Timestamp.from(start.plus(i, ChronoUnit.MINUTES)));
        }

        var activity = dashboard(admin.browser()).get("activity");

        assertThat(activity).hasSize(10);
        assertThat(activity.get(0).get("label").asString()).isEqualTo("Actualité « N11 » : publiée");
        assertThat(activity.get(9).get("label").asString()).isEqualTo("Actualité « N2 » : publiée");
        assertThat(activity.get(0).get("actorName").asString()).isEqualTo("Dialla");
        activity.forEach(entry -> assertThat(entry.get("label").asString()).doesNotStartWith("Connexion"));
    }

    @Test
    @DisplayName(
            "FR-006 : l'éditeur ne voit pas l'activité financière ni d'administration ; le trésorier que la finance")
    void activityIsScopedByRole() {
        var admin = openSession("ADMIN");
        var editor = openSession("EDITOR").browser();
        var treasurer = openSession("TREASURER").browser();
        jdbc.update("delete from audit_log");
        var now = Timestamp.from(Instant.now());
        for (var type : List.of(
                "NEWS",
                "CASH_TRANSACTION",
                "CASH_EXPORT",
                "DUE_EXPORT",
                "MEMBER",
                "USER",
                "setting",
                "HERO",
                "UNKNOWN")) {
            jdbc.update(
                    "insert into audit_log (user_id, action, content_type, content_id, label, created_at)"
                            + " values (?, 'x', ?, '1', ?, ?)",
                    admin.id(),
                    type,
                    "Entrée " + type,
                    now);
        }

        assertThat(labels(dashboard(editor))).containsExactly("Entrée NEWS");
        assertThat(labels(dashboard(treasurer)))
                .containsExactlyInAnyOrder(
                        "Entrée CASH_TRANSACTION", "Entrée CASH_EXPORT", "Entrée DUE_EXPORT", "Entrée MEMBER");
        assertThat(labels(dashboard(admin.browser()))).hasSize(9);
    }

    @Test
    @DisplayName("Entrée sans auteur : « Publication automatique »")
    void automaticEntryHasFallbackAuthor() {
        var editor = openSession("EDITOR").browser();
        jdbc.update("delete from audit_log");
        jdbc.update("insert into audit_log (user_id, action, content_type, content_id, label, created_at)"
                + " values (null, 'news.published', 'NEWS', '1', 'Actualité « A » : publiée', now())");

        var entry = dashboard(editor).get("activity").get(0);

        assertThat(entry.get("actorName").asString()).isEqualTo("Publication automatique");
    }

    @Test
    @DisplayName("SPEC 030 : salutation par le prénom ; actions en ligne et brouillons")
    void firstNameAndActionCounts() {
        var admin = openSession("ADMIN");
        jdbc.update("update users set name = 'Salou Camara' where id = ?", admin.id());

        var result = dashboard(admin.browser());

        assertThat(result.get("firstName").asString()).isEqualTo("Salou");
        assertThat(result.get("tiles").get("actions").get("published").asInt()).isZero();
        assertThat(result.get("tiles").get("actions").get("drafts").asInt()).isZero();
    }

    @Test
    @DisplayName("SPEC 030 : numéros de don manquants, pour l'administrateur seul")
    void missingDonationNumbers() {
        var admin = openSession("ADMIN").browser();
        var editor = openSession("EDITOR").browser();

        assertThat(types(dashboard(admin))).contains("DONATION_NUMBERS");
        assertThat(types(dashboard(editor))).doesNotContain("DONATION_NUMBERS");
    }

    private static List<String> labels(JsonNode dashboard) {
        var labels = new ArrayList<String>();
        dashboard.get("activity").forEach(entry -> labels.add(entry.get("label").asString()));
        return labels;
    }
}
