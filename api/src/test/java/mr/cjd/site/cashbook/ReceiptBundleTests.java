package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** « Justificatifs PDF » et statut « Enregistrée » ou « Validée » (SPEC 013.6). */
class ReceiptBundleTests extends CashBookIntegrationTest {

    @Test
    @DisplayName("Les justificatifs de la sélection sont réunis ; sans justificatif 422, sans session 401")
    void receiptsOfTheSelectionComeInOnePdf() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces", "CASH", 20000);
        var expense = id(record(treasurer, expense(cash, 500, "Craies", receipt(treasurer))));
        var donation = id(record(treasurer, income(cash, 500, "Don")));
        var path = BASE + "/transactions/receipts.pdf";

        var bundle = expected(treasurer.post(path, body(Map.of("ids", new Object[] {expense}))), HttpStatus.OK);
        assertThat(bundle.body()).startsWith("%PDF");
        expected(treasurer.post(path, body(Map.of("ids", new Object[] {donation}))), HttpStatus.UNPROCESSABLE_CONTENT);
        var anonymous = browser();
        anonymous.get("/api/auth/csrf");
        expected(anonymous.post(path, "{}"), HttpStatus.UNAUTHORIZED);
        var editor = openSession("EDITOR").browser();
        expected(editor.post(path, "{}"), HttpStatus.FORBIDDEN);
    }

    @Test
    @DisplayName("Le filtre distingue une opération enregistrée d'une dépense validée")
    void recordedAndValidatedAreDistinct() {
        var treasurer = openSession("TREASURER").browser();
        var admin = openSession("ADMIN").browser();
        var cash = account(treasurer, "Espèces", "CASH", 20000);
        record(treasurer, income(cash, 500, "Don"));
        var expense = id(record(treasurer, expense(cash, 500, "Craies", receipt(treasurer))));
        expected(admin.post(BASE + "/transactions/" + expense + "/validate", versioned(expense, "{}")), HttpStatus.OK);
        var base = BASE + "/transactions?status=VALIDATED&decided=";

        assertThat(labels(json(treasurer.get(base + "true")))).containsExactly("Craies");
        assertThat(labels(json(treasurer.get(base + "false")))).containsExactly("Don");
    }
}
