package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.common.ActivityChange;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 011.1, US1-3, FR-002, FR-003 et FR-005 : ce que le journal d'activité garde d'une opération de caisse. */
class TransactionActivityTests extends CashBookIntegrationTest {

    @Test
    @DisplayName("US1-3 : seuls les champs modifiés sont cités, avant et après ; le bénéficiaire reste absent")
    void updatedOperationShowsChangedFieldsOnly() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var receipt = receipt(treasurer);
        var operation = id(record(treasurer, expense(cash, 1500, "Cahiers", receipt)));

        edit(treasurer, operation, expense(cash, 1400, "Cahiers (20)", receipt));
        assertThat(journal("cash.transaction.updated"))
                .last()
                .isEqualTo(
                        "Dépense · Cahiers (20) · −1 400 MRU | montant : 1 500 MRU → 1 400 MRU ; libellé : Cahiers → Cahiers (20)");

        edit(
                treasurer,
                operation,
                with(expense(cash, 1400, "Cahiers (20)", receipt(treasurer)), "payee", "Nom Repère"));
        assertThat(journal("cash.transaction.updated"))
                .last()
                .isEqualTo("Dépense · Cahiers (20) · −1 400 MRU | bénéficiaire modifié ; justificatif modifié");
        assertThat(jdbc.queryForList("select audit_log::text from audit_log", String.class))
                .allSatisfy(row -> assertThat(row).doesNotContain("Repère", "Librairie de test"));
    }

    @Test
    @DisplayName("US1-3 : date, compte et catégorie sont cités par leur nom, avant et après")
    void updatedOperationNamesAccountAndCategory() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 5000);
        var bank = account(treasurer, "Banque", "BANK", 5000);
        var receipt = receipt(treasurer);
        var category = jdbc.queryForMap(
                "select id, name_fr from cash_category where direction = 'EXPENSE' and id <> ? limit 1", OTHER_EXPENSE);
        var first = with(
                expense(cash, 1500, "Cahiers", receipt),
                "date",
                LocalDate.now().minusDays(1).toString());
        var operation = id(record(treasurer, first));

        var second = with(expense(bank, 1500, "Cahiers", receipt), "categoryId", category.get("id"));
        edit(
                treasurer,
                operation,
                with(second, "date", LocalDate.now().minusDays(2).toString()));

        assertThat(journal("cash.transaction.updated"))
                .last()
                .isEqualTo("Dépense · Cahiers · −1 500 MRU | date : "
                        + ActivityChange.day(LocalDate.now().minusDays(1)) + " → "
                        + ActivityChange.day(LocalDate.now().minusDays(2))
                        + " ; compte : Espèces → Banque ; catégorie : Autre → " + category.get("name_fr"));
    }

    @Test
    @DisplayName("FR-003 : saisie, annulation, contre-passation et export portent un détail court")
    void everyOperationActivityHasADetail() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 1000);
        var operation = id(record(admin, income(cash, 2000, "Don")));
        assertThat(journal("cash.transaction.created")).last().isEqualTo("Recette · Don · +2 000 MRU");

        expected(
                admin.post(
                        BASE + "/transactions/" + operation + "/cancel",
                        versioned(operation, "{\"reason\":\"Doublon\"}")),
                HttpStatus.OK);
        assertThat(journal("cash.transaction.cancelled")).last().isEqualTo("Recette · Don · +2 000 MRU");
        assertThat(journal("cash.transaction.created")).last().isEqualTo("Recette · Annulation — Don · −2 000 MRU");

        expected(admin.get(BASE + "/transactions/export.csv"), HttpStatus.OK);
        assertThat(journal("cash.export")).last().isEqualTo("2 opérations");

        var bank = account(admin, "Banque", "BANK", 0);
        record(admin, transfer(cash, bank, 300));
        assertThat(journal("cash.transaction.created"))
                .last()
                .asString()
                .startsWith("Transfert · ")
                .endsWith(" · 300 MRU");
    }

    private void edit(TestHttpClient browser, UUID operation, Map<String, Object> input) {
        expected(browser.put(BASE + "/transactions/" + operation, versioned(operation, body(input))), HttpStatus.OK);
    }
}
