package mr.cjd.site.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.cashbook.CashBookIntegrationTest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** Éléments financiers du tableau de bord (SPEC 011, FR-001) : dépenses à valider, rejetées ; par rôle. */
class DashboardFinanceTests extends CashBookIntegrationTest {

    private JsonNode dashboard(TestHttpClient browser) {
        return json(expected(browser.get("/api/admin/dashboard"), HttpStatus.OK));
    }

    private static List<String> types(JsonNode dashboard) {
        var types = new ArrayList<String>();
        dashboard.get("todo").forEach(item -> types.add(item.get("type").asString()));
        return types;
    }

    private static JsonNode item(JsonNode dashboard, String type) {
        for (var item : dashboard.get("todo")) {
            if (item.get("type").asString().equals(type)) {
                return item;
            }
        }
        return null;
    }

    @Test
    @DisplayName("Administrateur : dépenses à valider, avec le nombre et le montant")
    void adminSeesExpensesToValidate() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Espèces", "CASH", 50_000);
        record(treasurer, expense(cash, 12_000, "Cahiers", receipt(treasurer)));
        record(treasurer, expense(cash, 8_500, "Stylos", receipt(treasurer)));

        var expenses = item(dashboard(admin), "EXPENSES_TO_VALIDATE");

        assertThat(expenses).isNotNull();
        assertThat(expenses.get("count").asInt()).isEqualTo(2);
        assertThat(expenses.get("amount").asLong()).isEqualTo(20_500);
        assertThat(types(dashboard(treasurer))).doesNotContain("EXPENSES_TO_VALIDATE");
    }

    @Test
    @DisplayName("Trésorier : dépenses rejetées à corriger ; l'éditeur ne voit aucun élément financier (SC-003)")
    void treasurerSeesRejectedExpenses() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var editor = openSession("EDITOR").browser();
        var cash = account(treasurer, "Espèces", "CASH", 50_000);
        var expense = id(record(treasurer, expense(cash, 1_500, "Cahiers", receipt(treasurer))));
        expected(
                admin.post(
                        BASE + "/transactions/" + expense + "/reject",
                        versioned(expense, "{\"reason\":\"Quantité manquante\"}")),
                HttpStatus.OK);

        var rejected = item(dashboard(treasurer), "REJECTED_EXPENSES");
        assertThat(rejected).isNotNull();
        assertThat(rejected.get("count").asInt()).isEqualTo(1);
        assertThat(types(dashboard(admin))).doesNotContain("REJECTED_EXPENSES", "EXPENSES_TO_VALIDATE");

        var forEditor = dashboard(editor);
        assertThat(types(forEditor)).doesNotContain("EXPENSES_TO_VALIDATE", "REJECTED_EXPENSES", "LATE_DUES");
        forEditor
                .get("activity")
                .forEach(
                        entry -> assertThat(entry.get("contentType").asString()).doesNotStartWith("CASH"));
    }
}
