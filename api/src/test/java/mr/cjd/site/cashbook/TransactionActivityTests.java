package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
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
                        "Cahiers (20) · 1 400 MRU | montant : 1 500 MRU → 1 400 MRU ; libellé : Cahiers → Cahiers (20)");

        edit(
                treasurer,
                operation,
                with(expense(cash, 1400, "Cahiers (20)", receipt(treasurer)), "payee", "Nom Repère"));
        assertThat(journal("cash.transaction.updated"))
                .last()
                .isEqualTo("Cahiers (20) · 1 400 MRU | bénéficiaire modifié ; justificatif modifié");
        assertThat(jdbc.queryForList("select audit_log::text from audit_log", String.class))
                .allSatisfy(row -> assertThat(row).doesNotContain("Repère", "Librairie de test"));
    }

    @Test
    @DisplayName("FR-003 : saisie, annulation, contre-passation et export portent un détail court")
    void everyOperationActivityHasADetail() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 1000);
        var operation = id(record(admin, income(cash, 2000, "Don")));
        assertThat(journal("cash.transaction.created")).last().isEqualTo("Don · 2 000 MRU");

        expected(
                admin.post(
                        BASE + "/transactions/" + operation + "/cancel",
                        versioned(operation, "{\"reason\":\"Doublon\"}")),
                HttpStatus.OK);
        assertThat(journal("cash.transaction.cancelled")).last().isEqualTo("Don · 2 000 MRU");
        assertThat(journal("cash.transaction.created")).last().isEqualTo("Annulation — Don · 2 000 MRU");

        expected(admin.get(BASE + "/transactions/export.csv"), HttpStatus.OK);
        assertThat(journal("cash.export")).last().isEqualTo("2 opérations");
    }

    private void edit(TestHttpClient browser, UUID operation, Map<String, Object> input) {
        expected(browser.put(BASE + "/transactions/" + operation, versioned(operation, body(input))), HttpStatus.OK);
    }
}
