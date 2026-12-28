package mr.cjd.site.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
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
        assertThat(expenses.get("titles")).hasSize(1); // « saisis par … » : un seul auteur pour les deux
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

    @Test
    @DisplayName("SPEC 030 : disponible et soldes des comptes, égaux à ceux de la caisse")
    void availableAndAccounts() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 50_000);
        record(treasurer, income(cash, 2_000, "Don"));

        var result = dashboard(treasurer);

        var available = result.get("tiles").get("available");
        assertThat(available.get("total").asLong()).isEqualTo(total(treasurer)).isEqualTo(52_000);
        assertThat(available.get("monthIncome").asLong()).isEqualTo(2_000);
        assertThat(available.get("monthExpense").asLong()).isZero();
        assertThat(result.get("accounts").get(0).get("name").asString()).isEqualTo("Espèces");
        assertThat(result.get("accounts").get(0).get("balance").asLong()).isEqualTo(52_000);
    }

    @Test
    @DisplayName("SPEC 030 : mois terminé à clôturer, pour l'administrateur seul")
    void monthToClose() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Espèces", "CASH", 50_000);
        record(treasurer, expense(cash, 2_000, "Cahiers", receipt(treasurer)));
        jdbc.update("update cash_transaction set transaction_date = date_trunc('month', now()) - interval '1 day'");

        var closing = item(dashboard(admin), "MONTH_TO_CLOSE");

        assertThat(closing).isNotNull();
        assertThat(closing.get("count").asInt()).isEqualTo(1);
        assertThat(closing.get("period").asString()).matches("\\d{4}-\\d{2}");
        assertThat(closing.has("amount")).isFalse(); // caisse pas encore comptée : aucun écart annoncé
        assertThat(types(dashboard(treasurer))).doesNotContain("MONTH_TO_CLOSE");

        var seen = balance(treasurer, cash);
        expected(
                treasurer.post(
                        BASE + "/counts",
                        body(Map.of("accountId", cash, "countedAmount", seen - 300, "theoreticalBalance", seen))),
                HttpStatus.CREATED);

        // Un manque comme un surplus s'affiche en valeur absolue.
        assertThat(item(dashboard(admin), "MONTH_TO_CLOSE").get("amount").asLong())
                .isEqualTo(300);
    }
}
