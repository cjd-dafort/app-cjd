package mr.cjd.site.clubimport;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;

/** SPEC 038, US5-3 et US5-6 : justificatif joint après coup à une opération reprise. */
class ImportedReceiptTests extends LoadedImportTest {

    private TestHttpClient treasurer;

    @BeforeEach
    void session() {
        treasurer = openSession("TREASURER").browser();
    }

    private UUID operation(String condition) {
        return jdbc.queryForObject(
                "select t.id from cash_transaction t join cash_category c on c.id = t.category_id where " + condition
                        + " order by t.number_year, t.number_seq limit 1",
                UUID.class);
    }

    private static TestHttpClient.Reply attach(TestHttpClient browser, UUID id, UUID receipt) {
        var fields = new HashMap<String, Object>();
        fields.put("receiptId", receipt);
        return browser.post(BASE + "/transactions/" + id + "/receipt", body(fields));
    }

    private static String code(TestHttpClient.Reply reply) {
        return json(reply).get("code").asString();
    }

    @Test
    @DisplayName("US5-3 : versement, adhésion, entrée et sortie reçoivent un justificatif, qui ne se retire plus")
    void everyImportedOperationAcceptsOneReceipt() {
        for (var condition : List.of(
                "t.date_pending and t.date_group_id is null",
                "c.name_fr = 'Adhésion'",
                "c.name_fr = 'Don'",
                "t.type = 'EXPENSE'")) {
            var id = operation(condition);
            var receipt = receipt(treasurer);

            var detail = json(expected(attach(treasurer, id, receipt), HttpStatus.OK));

            assertThat(detail.get("receipt").get("id").asString()).as(condition).isEqualTo(receipt.toString());
            assertThat(detail.get("canAddReceipt").asBoolean()).isFalse();
            assertThat(code(expected(attach(treasurer, id, receipt(treasurer)), HttpStatus.CONFLICT)))
                    .isEqualTo("RECEIPT_PRESENT");
            assertThatThrownBy(() -> jdbc.update("update cash_receipt set transaction_id = null where id = ?", receipt))
                    .isInstanceOf(DataAccessException.class);
        }
        assertThat(journal("cash.transaction.receipt_added")).hasSize(4);
    }

    @Test
    @DisplayName("Le justificatif d'un versement réparti vaut pour toutes ses parts, sans toucher à la date")
    void receiptCoversAllParts() {
        var id = operation("t.date_group_id is not null");
        var receipt = receipt(treasurer);
        var detail = json(expected(attach(treasurer, id, receipt), HttpStatus.OK));
        assertThat(detail.get("datePending").asBoolean()).isTrue();

        var other = UUID.fromString(detail.get("otherParts").get(0).get("id").asString());
        var seen = json(treasurer.get(BASE + "/transactions/" + other));
        assertThat(seen.get("canAddReceipt").asBoolean()).isFalse();
        assertThat(seen.get("otherParts").get(0).get("receipt").get("id").asString())
                .isEqualTo(receipt.toString());
        assertThat(code(expected(attach(treasurer, other, receipt(treasurer)), HttpStatus.CONFLICT)))
                .isEqualTo("RECEIPT_PRESENT");
    }

    @Test
    @DisplayName("Refusé : opération ordinaire ou annulée, fichier absent, d'un autre ou déjà joint")
    void otherCasesAreRefused() {
        var account = jdbc.queryForObject("select id from cash_account", UUID.class);
        var ordinary = id(record(treasurer, income(account, 10, "Don du jour")));
        assertThat(code(expected(attach(treasurer, ordinary, receipt(treasurer)), HttpStatus.CONFLICT)))
                .isEqualTo("NOT_IMPORTED");

        var fee = operation("c.name_fr = 'Adhésion'");
        expected(attach(treasurer, fee, null), HttpStatus.BAD_REQUEST);
        expected(attach(treasurer, fee, UUID.randomUUID()), HttpStatus.BAD_REQUEST);
        var admin = openSession("ADMIN").browser();
        expected(attach(treasurer, fee, receipt(admin)), HttpStatus.BAD_REQUEST);
        var used = receipt(treasurer);
        expected(attach(treasurer, operation("t.type = 'EXPENSE'"), used), HttpStatus.OK);
        expected(attach(treasurer, fee, used), HttpStatus.BAD_REQUEST);

        expected(
                admin.post(BASE + "/transactions/" + fee + "/cancel", versioned(fee, body(Map.of("reason", "Erreur")))),
                HttpStatus.OK);
        expected(attach(treasurer, fee, receipt(treasurer)), HttpStatus.CONFLICT);
        expected(attach(treasurer, UUID.randomUUID(), receipt(treasurer)), HttpStatus.NOT_FOUND);
    }

    @Test
    @DisplayName("US5-6 : 401 sans session, 403 pour un éditeur")
    void reservedToTreasurerAndAdmin() {
        var id = operation("c.name_fr = 'Adhésion'");
        expected(attach(browser(), id, UUID.randomUUID()), HttpStatus.UNAUTHORIZED);
        expected(attach(openSession("EDITOR").browser(), id, UUID.randomUUID()), HttpStatus.FORBIDDEN);
    }

    @Test
    @DisplayName("Une dépense reprise ne se modifie pas par le formulaire")
    void importedExpenseIsNotEditable() {
        var id = operation("t.type = 'EXPENSE'");
        var detail = json(openSession("ADMIN").browser().get(BASE + "/transactions/" + id));
        assertThat(detail.get("canEdit").asBoolean()).isFalse();
        assertThat(detail.get("imported").asBoolean()).isTrue();
    }
}
