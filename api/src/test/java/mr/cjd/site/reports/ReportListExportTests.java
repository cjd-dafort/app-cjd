package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Map;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.common.WorkbookText;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 015.3, US2 : exports des listes des rapports, lignes et ordre de l'écran, journalisés. */
class ReportListExportTests extends ReportsIntegrationTest {

    private static final String REPORTS = "/api/admin/reports/";

    private TestHttpClient.BytesReply export(TestHttpClient browser, String path, List<String> ids) {
        var reply = browser.postForBytes(REPORTS + path, body(Map.of("ids", ids)));
        assertThat(reply.status()).as(path).isEqualTo(200);
        return reply;
    }

    private static String text(byte[] file) {
        try (var document = Loader.loadPDF(file)) {
            return new PDFTextStripper().getText(document).replace('\u00a0', ' ');
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Test
    @DisplayName("Catégories : seules les lignes demandées, dans l'ordre de l'écran, inscrites au journal")
    void categoriesKeepScreenRowsAndOrder() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, day(1), 30_000, DONATION);
        expenseOn(admin, cash, day(3), 9_000, COURSES);
        expenseOn(admin, cash, day(4), 3_000, TRANSPORT);
        int year = currentYear().start();
        var ids = List.of("EXPENSE:Transport", "EXPENSE:Cours et fournitures", "EXPENSE:Inconnue");

        var file = export(treasurer(), "categories/export.pdf?year=" + year, ids);

        assertThat(file.header("Content-Type")).isEqualTo("application/pdf");
        assertThat(file.header("Content-Disposition"))
                .contains("categories-" + currentYear().label() + ".pdf");
        assertThat(file.header("Cache-Control")).contains("no-store");
        var text = text(file.bytes());
        assertThat(text)
                .contains("Exercice " + currentYear().label() + " · 2 lignes")
                .contains("Part (%)")
                .contains("3 000")
                .contains("75")
                .doesNotContain("30 000", "Inconnue");
        assertThat(text.indexOf("Transport")).isLessThan(text.indexOf("Cours et fournitures"));
        assertThat(jdbc.queryForObject(
                        "select label from audit_log where action = 'report.exported' order by id desc limit 1",
                        String.class))
                .contains("Catégories", "PDF");
    }

    @Test
    @DisplayName("Une part non nulle arrondie à 0 sort « < 1 % », en Excel comme en PDF")
    void tinyShareIsNotWrittenAsZero() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, day(1), 200_000, DONATION);
        expenseOn(admin, cash, day(3), 100_000, COURSES);
        expenseOn(admin, cash, day(4), 100, TRANSPORT);
        int year = currentYear().start();
        var ids = List.of("EXPENSE:Transport");

        var sheet = export(treasurer(), "categories/export.xlsx?year=" + year, ids);
        var pdf = export(treasurer(), "categories/export.pdf?year=" + year, ids);

        // Dans le classeur, « < » est écrit en entité XML.
        assertThat(WorkbookText.of(sheet.bytes())).contains("&lt; 1 %");
        assertThat(text(pdf.bytes())).contains("< 1 %");
    }

    @Test
    @DisplayName("Catégories d'origine : libellés de la planche, à l'écran et à l'export")
    void seededCategoriesUseTheBoardLabels() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, day(1), 30_000, DONATION);
        int year = currentYear().start();

        var report = json(expected(treasurer().get(REPORTS + "annual?year=" + year), HttpStatus.OK));
        var file = export(treasurer(), "categories/export.xlsx?year=" + year, List.of("INCOME:Dons"));

        assertThat(report.get("incomeByCategory").get(0).get("label").asString())
                .isEqualTo("Dons");
        assertThat(WorkbookText.of(file.bytes())).contains("Dons");
    }

    @Test
    @DisplayName("Soldes par compte : colonnes datées de l'exercice et chiffres du bilan")
    void accountsMatchTheReport() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Coffre", "CASH", 2000);
        incomeOn(admin, cash, day(1), 30_000, DONATION);

        var file =
                export(treasurer(), "accounts/export.xlsx?year=" + currentYear().start(), List.of("Coffre"));

        assertThat(file.header("Content-Disposition"))
                .contains("soldes-" + currentYear().label() + ".xlsx");
        assertThat(WorkbookText.of(file.bytes()))
                .contains("Au 1er sept. " + currentYear().start(), "Entrées", "Sorties", "Coffre", "32000");
    }

    @Test
    @DisplayName("Subventions : financeur, projet, chiffres et statut, sans exercice")
    void grantsWithFiguresAndStatus() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        var spent = grant(treasurer(), "AJDD", 50_000);
        var id = spent.get("id").asString();
        var income = incomeOn(admin, cash, day(1), 20_000, DONATION);
        var expense = expenseOn(admin, cash, day(2), 20_000, COURSES);
        expected(allocate(treasurer(), income, id, null), HttpStatus.OK);
        expected(allocate(treasurer(), expense, id, null), HttpStatus.OK);
        changeStatus(treasurer(), id, "ONGOING");
        var other = grant(treasurer(), "UDDS", 10_000).get("id").asString();

        var file = export(treasurer(), "grants/export.xlsx", List.of(id, other));

        var sheet = WorkbookText.of(file.bytes());
        assertThat(sheet).contains("Financeur", "Projet", "AJDD", "UDDS", "20000", "Soldée", "Accordée");
    }

    @Test
    @DisplayName("Saisie invalide : 400 ; liste ou format inconnus : 404 ; rien au journal")
    void invalidRequestsAreRefused() {
        var treasurer = treasurer();
        int year = currentYear().start();
        expected(treasurer.post(REPORTS + "categories/export.xlsx", "{\"ids\":[]}"), HttpStatus.BAD_REQUEST);
        expected(treasurer.post(REPORTS + "accounts/export.xlsx?year=" + year, "{}"), HttpStatus.BAD_REQUEST);
        expected(treasurer.post(REPORTS + "members/export.xlsx?year=" + year, "{\"ids\":[]}"), HttpStatus.NOT_FOUND);
        expected(treasurer.post(REPORTS + "accounts/export.csv?year=" + year, "{\"ids\":[]}"), HttpStatus.NOT_FOUND);
        assertThat(auditActions()).doesNotContain("report.exported");
    }

    @Test
    @DisplayName("Sans jeton CSRF, l'export est refusé")
    void csrfIsRequired() {
        var reply = treasurer().withoutCsrf("POST", REPORTS + "grants/export.xlsx", "{\"ids\":[]}");
        assertThat(reply.status()).isEqualTo(403);
    }
}
