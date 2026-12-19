package mr.cjd.site.members;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.members.domain.DueReceiptService;
import org.apache.pdfbox.Loader;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** SPEC 022, US2-7 (T031) : reçu PDF numéroté, nom arabe, annulation, anonymisation, paiement ancien. */
class DueReceiptTests extends MembersIntegrationTest {

    @Autowired
    private DueReceiptService receipts;

    private JsonNode paid(TestHttpClient admin, UUID member) {
        scale(admin, pastYear(), 500);
        var account = account(admin, "Espèces", "CASH", 0);
        return json(expected(
                pay(admin, member, pastYear(), payment(account, 700, 1000, List.of(2, 3))), HttpStatus.CREATED));
    }

    private static String path(JsonNode recorded) {
        return DUES + "/payments/" + recorded.get("id").asString() + "/receipt.pdf";
    }

    private TestHttpClient.BytesReply pdf(TestHttpClient browser, JsonNode recorded) throws IOException {
        var reply = browser.getBytes(path(recorded));
        assertThat(reply.status()).isEqualTo(200);
        try (var document = Loader.loadPDF(reply.bytes())) {
            assertThat(document.getNumberOfPages()).isEqualTo(1);
            var box = document.getPage(0).getMediaBox();
            // A5 : 148 × 210 mm.
            assertThat(box.getWidth()).isBetween(419f, 420f);
            assertThat(box.getHeight()).isBetween(595f, 596f);
        }
        return reply;
    }

    @Test
    void receiptIsAnUncachedNumberedPdf() throws IOException {
        var admin = openSession("ADMIN").browser();
        var recorded = paid(admin, member(admin, "Aminetou"));
        var number = recorded.get("receiptNumber").asString();
        var reply = pdf(admin, recorded);
        assertThat(reply.header("Content-Type")).isEqualTo("application/pdf");
        assertThat(reply.header("Cache-Control")).contains("no-store");
        assertThat(reply.header("Content-Disposition")).contains("recu-" + number + ".pdf");

        var print = receipts.print(id(recorded));
        assertThat(print.number()).isEqualTo(number);
        assertThat(print.member()).isEqualTo("Aminetou");
        assertThat(print.amount()).isEqualTo(700);
        assertThat(print.account()).isEqualTo("Espèces");
        assertThat(print.fiscalYear()).isEqualTo(pastYear());
        assertThat(print.months()).extracting("month").containsExactly(2, 3);
        assertThat(print.months()).extracting("amount").containsExactly(500L, 200L);
        assertThat(print.cancelled()).isFalse();
    }

    @Test
    void arabicAndLongNamesAreRendered() throws IOException {
        var admin = openSession("ADMIN").browser();
        pdf(admin, paid(admin, member(admin, "محمد ولد أحمد سالم")));
        var account = account(admin, "Compte au nom très long", "BANK", 0);
        var id = member(admin, "Mariem Mint Mohamed ".repeat(5).strip());
        var all = List.of(0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11);
        pdf(admin, json(expected(pay(admin, id, pastYear(), payment(account, 6000, 6000, all)), HttpStatus.CREATED)));
    }

    @Test
    void cancelledReceiptKeepsItsNumberAndIsMarked() throws IOException {
        var admin = openSession("ADMIN").browser();
        var recorded = paid(admin, member(admin, "Annulé"));
        var valid = pdf(admin, recorded).bytes().length;
        expected(
                admin.post(
                        DUES + "/payments/" + recorded.get("id").asString() + "/cancel",
                        body(Map.of("reason", "Erreur"))),
                HttpStatus.NO_CONTENT);
        assertThat(receipts.print(id(recorded)).cancelled()).isTrue();
        assertThat(receipts.print(id(recorded)).number())
                .isEqualTo(recorded.get("receiptNumber").asString());
        assertThat(pdf(admin, recorded).bytes().length).isNotEqualTo(valid);
    }

    @Test
    void anonymizedMemberNoLongerAppearsOnTheReceipt() {
        var admin = openSession("ADMIN").browser();
        var id = member(admin, "Nom à oublier");
        var recorded = paid(admin, id);
        expected(admin.post(MEMBERS + "/" + id + "/anonymize", "{}"), HttpStatus.OK);
        assertThat(receipts.print(id(recorded)).member()).isEqualTo("Membre anonymisé");
    }

    @Test
    void paymentFromBeforeTheSpecHasNoReceipt() {
        var admin = openSession("ADMIN").browser();
        var recorded = paid(admin, member(admin, "Ancien paiement"));
        jdbc.update("delete from due_receipt");
        expected(admin.get(path(recorded)), HttpStatus.NOT_FOUND);
        expected(admin.get(DUES + "/payments/" + UUID.randomUUID() + "/receipt.pdf"), HttpStatus.NOT_FOUND);
    }
}
