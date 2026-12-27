package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.common.WorkbookText;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 011.2, US4 : exports Excel et PDF de la caisse (FR-008, SC-005). */
class TransactionExportTests extends CashBookIntegrationTest {

    private static final String EXPORT = BASE + "/transactions/export.";

    private static String request(Map<String, ?> filter, String sort, List<UUID> ids) {
        var request = new LinkedHashMap<String, Object>();
        request.put("filter", filter);
        request.put("sort", sort);
        request.put("ids", ids);
        return body(request);
    }

    private static TestHttpClient.BytesReply export(TestHttpClient browser, String format, String request) {
        var reply = browser.postForBytes(EXPORT + format, request);
        assertThat(reply.status())
                .as(reply.status() == 200 ? "" : new String(reply.bytes(), StandardCharsets.UTF_8))
                .isEqualTo(200);
        return reply;
    }

    private static String text(byte[] file) {
        try (var document = Loader.loadPDF(file)) {
            return new PDFTextStripper().getText(document).replace('\u00a0', ' ');
        } catch (IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
    }

    @Test
    @DisplayName("Tout le résultat sort, pas seulement la page affichée (US4-3)")
    void exportsEveryPage() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Coffre", "CASH", 0);
        for (int i = 10; i < 40; i++) {
            record(treasurer, income(cash, i, "Don numéro " + i));
        }
        var sheet = WorkbookText.of(
                export(treasurer, "xlsx", request(Map.of(), "LABEL,asc", null)).bytes());
        for (int i = 10; i < 40; i++) {
            assertThat(sheet).contains("Don numéro " + i);
        }
        var ids = json(expected(treasurer.get(BASE + "/transactions/ids?sort=LABEL,desc"), HttpStatus.OK))
                .get("ids");
        assertThat(ids).hasSize(30);
        assertThat(jdbc.queryForObject(
                        "select label from cash_transaction where id = ?",
                        String.class,
                        UUID.fromString(ids.get(0).asString())))
                .isEqualTo("Don numéro 39");
    }

    @Test
    @DisplayName("Mêmes lignes et même ordre que l'écran, dans les deux formats, deux inscriptions au journal")
    void exportsTheFilteredList() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Coffre", "CASH", 10000);
        record(treasurer, expense(cash, 1500, "Cahiers", receipt(treasurer)));
        record(treasurer, expense(cash, 500, "Agrafes", receipt(treasurer)));
        record(treasurer, income(cash, 100, "Don exclu"));
        var request = request(Map.of("tab", "EXPENSE", "q", "librairie"), "LABEL,asc", null);

        var workbook = export(treasurer, "xlsx", request);
        assertThat(workbook.header("Content-Disposition"))
                .contains("caisse-" + LocalDate.now(ZoneId.of("Africa/Nouakchott")) + ".xlsx");
        assertThat(workbook.header("Cache-Control")).contains("no-store");
        var sheet = WorkbookText.of(workbook.bytes());
        assertThat(sheet).contains("Cahiers").doesNotContain("Don exclu");
        assertThat(sheet.indexOf("Agrafes")).isLessThan(sheet.indexOf("Cahiers"));

        var pdf = export(treasurer, "pdf", request);
        assertThat(pdf.header("Content-Type")).startsWith("application/pdf");
        assertThat(pdf.header("Cache-Control")).contains("no-store");
        var text = text(pdf.bytes());
        assertThat(text).contains("Cahiers").contains("-1 500").doesNotContain("Don exclu");
        assertThat(text.indexOf("Agrafes")).isLessThan(text.indexOf("Cahiers"));

        var logged = jdbc.queryForList("select * from audit_log where action = 'cash.export' order by id");
        assertThat(logged).hasSize(2);
        assertThat(logged.get(0).toString()).contains("Excel · 2 opérations").doesNotContainIgnoringCase("librairie");
        assertThat(logged.get(1).toString()).contains("PDF · 2 opérations").doesNotContain("Cahiers");
    }

    @Test
    @DisplayName("Sélection : seulement les lignes cochées qui répondent encore aux filtres")
    void exportsTheSelection() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Coffre", "CASH", 0);
        var kept = id(record(treasurer, income(cash, 100, "Don gardé")));
        var outside = id(record(treasurer, income(cash, 100, "Subvention")));
        record(treasurer, income(cash, 100, "Don non coché"));

        var sheet =
                WorkbookText.of(export(treasurer, "xlsx", request(Map.of("q", "GARDE"), null, List.of(kept, outside)))
                        .bytes());
        assertThat(sheet).contains("Don gardé").doesNotContain("Subvention", "Don non coché");
    }

    @Test
    @DisplayName("Aucune ligne ou plus de 10 000 : 422, rien au journal")
    void refusesEmptyAndTooLong() {
        var treasurer = openSession("TREASURER");
        var cash = account(treasurer.browser(), "Coffre", "CASH", 0);
        assertThat(treasurer.browser().postForBytes(EXPORT + "xlsx", "{}").status())
                .isEqualTo(422);
        manyIncomes(cash, treasurer.id(), 10_001);
        for (var format : List.of("xlsx", "pdf")) {
            var reply = treasurer.browser().postForBytes(EXPORT + format, "{}");
            assertThat(reply.status()).isEqualTo(422);
            assertThat(new String(reply.bytes(), StandardCharsets.UTF_8)).contains("Filtrez la liste");
        }
        assertThat(auditActions()).doesNotContain("cash.export");
    }
}
