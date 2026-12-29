package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.zip.ZipFile;
import javax.xml.parsers.DocumentBuilderFactory;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.media.ImageFactory;
import mr.cjd.site.reports.infra.GrantReportPdf;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.w3c.dom.Element;
import tools.jackson.databind.JsonNode;

/** SPEC 015.1, US4 : rapport d'une subvention en PDF et en classeur Excel (FR-010, SC-003, SC-004). */
class GrantExportTests extends ReportsIntegrationTest {

    @MockitoSpyBean
    private GrantReportPdf pdf;

    private TestHttpClient admin;
    private UUID cash;

    @BeforeEach
    void openCash() {
        admin = openSession("ADMIN").browser();
        cash = account(admin, "Banque", "BANK", 1_000_000);
    }

    /** Subvention avec une recette, deux dépenses comptées, une sans justificatif à valider et une annulée. */
    private String scenario(Map<String, Object> changes) {
        var grant = updateGrant(treasurer(), grant(treasurer(), "Bailleur X", 500_000), changes);
        var id = grant.get("id").asString();
        var without = pendingExpenseOn(treasurer(), cash, day(0), 900, TRANSPORT);
        jdbc.update("update cash_receipt set transaction_id = null where transaction_id = ?", without);
        var cancelled = expenseOn(admin, cash, day(0), 20_000, TRANSPORT);
        var formula = with(
                with(
                        expense(cash, 5_000, "=HYPERLINK(\"http://exemple.test\")", receipt(treasurer())),
                        "date",
                        day(0).toString()),
                "categoryId",
                TRANSPORT);
        var third = id(record(treasurer(), formula));
        validate(admin, third);
        expected(
                treasurer()
                        .post(
                                GRANTS + "/" + id + "/allocations",
                                body(Map.of(
                                        "transactionIds",
                                        List.of(
                                                incomeOn(admin, cash, day(0), 250_000, DONATION),
                                                expenseOn(admin, cash, day(0), 80_000, COURSES),
                                                third,
                                                without,
                                                cancelled)))),
                HttpStatus.OK);
        cancel(admin, cancelled);
        return id;
    }

    private TestHttpClient.BytesReply export(String id, String extension) {
        var reply = treasurer().getBytes(GRANTS + "/" + id + "/report." + extension);
        assertThat(reply.status()).isEqualTo(200);
        assertThat(reply.header("Cache-Control")).contains("no-store");
        assertThat(reply.header("X-Content-Type-Options")).isEqualTo("nosniff");
        assertThat(reply.header("Content-Disposition"))
                .startsWith("attachment")
                .contains("rapport-subvention-" + LocalDate.now(ZoneId.of("Africa/Nouakchott")) + "." + extension);
        return reply;
    }

    private GrantReportPdf.Print printed() {
        var captor = ArgumentCaptor.forClass(GrantReportPdf.Print.class);
        verify(pdf, atLeastOnce()).render(captor.capture());
        return captor.getValue();
    }

    @Test
    @DisplayName("US4-1, SC-003 : le PDF imprime les chiffres, opérations et numéros de la fiche, et le logo")
    void pdfPrintsTheSameReportAsTheScreen() throws IOException {
        var id = scenario(Map.of("partnerId", partner(admin, "Fondation d'essai"), "titleAr", "دروس الدعم المدرسي"));
        var reply = export(id, "pdf");

        assertThat(reply.header("Content-Type")).isEqualTo("application/pdf");
        try (var document = Loader.loadPDF(reply.bytes())) {
            assertThat(document.getNumberOfPages()).isEqualTo(1);
            var box = document.getPage(0).getMediaBox();
            // A4 : 210 × 297 mm.
            assertThat(box.getWidth()).isBetween(595f, 596f);
            assertThat(box.getHeight()).isBetween(841f, 843f);
            assertThat(document.getDocumentCatalog().getLanguage()).isEqualTo("fr");
            assertThat(document.getDocumentInformation().getTitle()).startsWith("Rapport de subvention · Fondation");
        }
        var print = printed();
        assertThat(print.partnerLogo()).startsWith(0xFF, 0xD8, 0xFF);
        assertThat(print.report().grant().grant().getFunder()).isEqualTo("Fondation d'essai");
        assertThat(print.report().grant().grant().getTitleAr()).isEqualTo("دروس الدعم المدرسي");

        var screen = getJson(treasurer(), GRANTS + "/" + id + "/report");
        assertThat(tree(print.report().transactions())).isEqualTo(screen.get("transactions"));
        assertThat(tree(print.report().byCategory())).isEqualTo(screen.get("byCategory"));
        var figures = tree(print.report().grant().figures());
        figures.properties()
                .forEach(f -> assertThat(f.getValue())
                        .as(f.getKey())
                        .isEqualTo(screen.get("grant").get(f.getKey())));
    }

    /** Même forme que la réponse de l'API (types de nombres compris). */
    private static JsonNode tree(Object value) {
        return JSON.readTree(JSON.writeValueAsString(value));
    }

    @Test
    @DisplayName("US4-1 : logo absent, SVG ou illisible, le PDF est produit avec le nom seul")
    void missingSvgOrBrokenLogoIsSkipped() {
        var id = scenario(Map.of());
        export(id, "pdf");
        assertThat(printed().partnerLogo()).isNull();

        var partner = partner(admin, "Fondation d'essai");
        var svg = json(expected(
                admin.postFile(
                        "/api/admin/media",
                        Map.of("slot", "PARTNER_LOGO"),
                        "file",
                        "logo.svg",
                        "image/svg+xml",
                        ImageFactory.cleanSvg()),
                HttpStatus.CREATED));
        jdbc.update("update partner set logo_id = ? where id = ?", id(svg), partner);
        changePartner(id, partner);
        export(id, "pdf");
        assertThat(printed().partnerLogo()).isNull();

        var report = printed().report();
        var broken = "pas une image".getBytes(StandardCharsets.UTF_8);
        assertThat(pdf.render(new GrantReportPdf.Print(report, "Club", broken, broken, LocalDate.now())))
                .startsWith('%', 'P', 'D', 'F');
    }

    @Test
    @DisplayName("FR-003 : un partenaire renommé porte son nom actuel dans le rapport")
    void renamedPartnerKeepsItsCurrentName() throws IOException {
        var partner = partner(admin, "Ancien nom");
        var id = scenario(Map.of("partnerId", partner));
        jdbc.update("update partner set name = 'Nouveau nom' where id = ?", partner);
        try (var document = Loader.loadPDF(export(id, "pdf").bytes())) {
            assertThat(document.getDocumentInformation().getTitle()).contains("Nouveau nom");
        }
        assertThat(printed().report().grant().funderName()).isEqualTo("Nouveau nom");
    }

    private void changePartner(String grantId, UUID partner) {
        updateGrant(treasurer(), getJson(treasurer(), GRANTS + "/" + grantId), Map.of("partnerId", partner));
    }

    @Test
    @DisplayName("US4-1 : l'objet arabe et un très long mot sont dessinés, sans sortir de la page")
    void arabicAndLongWordsStayInsideThePage() throws IOException {
        var id = scenario(Map.of("title", "x".repeat(140)));
        var without = render(export(id, "pdf").bytes());
        updateGrant(
                treasurer(),
                getJson(treasurer(), GRANTS + "/" + id),
                Map.of("titleAr", "دروس الدعم ".repeat(12).strip()));
        var with = render(export(id, "pdf").bytes());
        assertThat(inked(with, 0, with.getWidth())).isGreaterThan(inked(without, 0, without.getWidth()));
        // Marges de 15 mm : rien n'y est dessiné.
        int margin = with.getWidth() * 14 / 210;
        assertThat(inked(with, 0, margin)).isZero();
        assertThat(inked(with, with.getWidth() - margin, with.getWidth())).isZero();
    }

    private static BufferedImage render(byte[] content) throws IOException {
        try (var document = Loader.loadPDF(content)) {
            return new PDFRenderer(document).renderImageWithDPI(0, 100);
        }
    }

    private static int inked(BufferedImage image, int from, int to) {
        int count = 0;
        for (int x = from; x < to; x++) {
            for (int y = 0; y < image.getHeight(); y++) {
                if ((image.getRGB(x, y) & 0xFF) < 200) {
                    count++;
                }
            }
        }
        return count;
    }

    @Test
    @DisplayName("US4-2, SC-003 : le classeur porte les chiffres et opérations de la fiche, en nombres et en dates")
    void workbookHasUsableNumbersAndDates() {
        var id = scenario(Map.of("titleAr", "دروس"));
        var reply = export(id, "xlsx");
        assertThat(reply.header("Content-Type"))
                .isEqualTo("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        var parts = unzip(reply.bytes());
        assertThat(elements(parts.get("xl/workbook.xml"), "sheet"))
                .extracting(sheet -> sheet.getAttribute("name"))
                .containsExactly("Synthèse", "Opérations", "Catégories");

        var screen = getJson(treasurer(), GRANTS + "/" + id + "/report");
        var grant = screen.get("grant");
        var summary = new LinkedHashMap<String, Object>();
        rows(parts, 1).forEach(row -> summary.put((String) row.get(0), row.get(1)));
        assertThat(summary)
                .containsEntry("Bailleur", "Bailleur X")
                .containsEntry("Objet", grant.get("title").asString())
                .containsEntry("Objet (arabe)", "دروس")
                .containsEntry("Début", serial(grant.get("startDate").asString()))
                .containsEntry("Fin", serial(grant.get("endDate").asString()))
                .containsEntry("Statut", "Accordée");
        Map.of(
                        "Accordé (MRU)", "grantedAmount",
                        "Reçu (MRU)", "received",
                        "Dépensé (MRU)", "spent",
                        "Reste (MRU)", "remaining",
                        "Part du reçu dépensée (%)", "spentShare",
                        "À recevoir (MRU)", "toReceive",
                        "Dépassement du reçu (MRU)", "receivedOverrun",
                        "Dépassement de l'accordé (MRU)", "overrun")
                .forEach((label, field) -> assertThat(summary)
                        .containsEntry(label, grant.get(field).asDouble()));

        var rows = rows(parts, 2);
        assertThat(rows).hasSize(6);
        for (int i = 0; i < 5; i++) {
            var line = screen.get("transactions").get(i);
            var row = rows.get(i + 1);
            boolean expense = line.get("type").asString().equals("EXPENSE");
            assertThat(row.get(0)).isEqualTo(serial(line.get("date").asString()));
            assertThat(row.get(1)).isEqualTo(expense ? "Dépense" : "Recette");
            assertThat(row.get(2)).isEqualTo(line.get("label").asString());
            assertThat(row.get(3)).isEqualTo(line.get("category").asString());
            assertThat(row.get(4)).isEqualTo(line.get("amount").asDouble());
            assertThat(row.get(6)).isEqualTo(line.get("counted").asBoolean() ? "Oui" : "Non");
            assertThat(row.get(7))
                    .isEqualTo(
                            !expense
                                    ? null
                                    : line.get("receiptNumber").isNull()
                                            ? "Sans justificatif"
                                            : line.get("receiptNumber").asString());
            assertThat(row.get(8))
                    .isEqualTo(
                            line.get("receiptReference").isNull()
                                    ? null
                                    : line.get("receiptReference").asString());
        }

        var categories = rows(parts, 3);
        assertThat(categories).hasSize(screen.get("byCategory").size() + 2);
        for (int i = 0; i < screen.get("byCategory").size(); i++) {
            var line = screen.get("byCategory").get(i);
            assertThat(categories.get(i + 1))
                    .containsEntry(0, line.get("label").asString())
                    .containsEntry(1, line.get("amount").asDouble())
                    .containsEntry(2, line.get("percent").asDouble());
        }
    }

    @Test
    @DisplayName("FR-010 : ni formule, ni bénéficiaire, ni auteur de saisie dans le classeur ni dans le PDF")
    void exportsCarryNoFormulaNorPersonalData() {
        var id = scenario(Map.of());
        var parts = unzip(export(id, "xlsx").bytes());
        var content = String.join("", parts.values());
        assertThat(content).contains("HYPERLINK").doesNotContain("<f>", "<f ");
        // Bénéficiaire et auteur des opérations de test.
        assertThat(content).doesNotContain("Librairie de test", "Membre de test");
        export(id, "pdf");
        // Le PDF ne reçoit que le rapport : aucune de ses lignes ne porte ces données.
        assertThat(JSON.writeValueAsString(printed().report().transactions()))
                .doesNotContain("Librairie de test", "Membre de test");
    }

    @Test
    @DisplayName("US4-3 : chaque export est au journal ; un échec est signalé et ne laisse aucune trace")
    void exportsAreLoggedAndFailuresAreNot() {
        var id = grant(treasurer(), "Bailleur X", 1_000).get("id").asString();
        // Sans opération rattachée, les exports restent possibles.
        export(id, "pdf");
        export(id, "xlsx");
        var name = "Rapport de subvention · Bailleur X · Cours du bac "
                + currentYear().label();
        assertThat(journal("report.exported")).containsExactly(name + " · PDF", name + " · Excel");

        doThrow(new IllegalStateException("panne d'essai")).when(pdf).render(any());
        assertThat(treasurer().getBytes(GRANTS + "/" + id + "/report.pdf").status())
                .isEqualTo(500);
        assertThat(journal("report.exported")).hasSize(2);

        for (var extension : List.of("pdf", "xlsx")) {
            assertThat(treasurer()
                            .getBytes(GRANTS + "/" + UUID.randomUUID() + "/report." + extension)
                            .status())
                    .isEqualTo(404);
        }
        assertThat(treasurer().get(GRANTS + "/" + id + "/report/export.csv").status())
                .isEqualTo(404);
    }

    @Test
    @DisplayName("SC-004 : 200 opérations en moins de 5 secondes, sur plusieurs pages")
    void twoHundredTransactionsInUnderFiveSeconds() throws IOException {
        var id = grant(treasurer(), "Bailleur X", 500_000).get("id").asString();
        var author = jdbc.queryForObject("select id from users where role = 'ADMIN' limit 1", UUID.class);
        for (int i = 0; i < 200; i++) {
            var tx = UUID.randomUUID();
            jdbc.update(
                    "insert into cash_transaction (id, type, transaction_date, amount, account_id, category_id,"
                            + " label, status, created_by, created_at)"
                            + " values (?, ?, ?, 10, ?, ?, ?, 'VALIDATED', ?, now())",
                    tx,
                    i % 4 == 0 ? "INCOME" : "EXPENSE",
                    day(1),
                    cash,
                    i % 4 == 0 ? DONATION : COURSES,
                    "Achat de fournitures scolaires pour les élèves du collège, lot " + i,
                    author);
            jdbc.update(
                    "insert into transaction_allocation (transaction_id, grant_id, updated_by, updated_at)"
                            + " values (?, ?::uuid, ?, now())",
                    tx,
                    id,
                    author);
        }
        for (var extension : List.of("pdf", "xlsx")) {
            var start = System.nanoTime();
            var content = export(id, extension).bytes();
            assertThat(Duration.ofNanos(System.nanoTime() - start))
                    .as(extension)
                    .isLessThan(Duration.ofSeconds(5));
            if (extension.equals("pdf")) {
                try (var document = Loader.loadPDF(content)) {
                    assertThat(document.getNumberOfPages()).isGreaterThan(3);
                }
            }
        }
    }

    /** Numéro de série d'une date dans un tableur. */
    private static double serial(String date) {
        return ChronoUnit.DAYS.between(LocalDate.of(1899, 12, 30), LocalDate.parse(date));
    }

    /** Lignes non vides d'une feuille : texte ou nombre, par numéro de colonne. */
    private static List<Map<Integer, Object>> rows(Map<String, String> parts, int sheet) {
        var strings = new ArrayList<String>();
        for (var item : elements(parts.get("xl/sharedStrings.xml"), "si")) {
            strings.add(item.getTextContent());
        }
        var rows = new ArrayList<Map<Integer, Object>>();
        for (var row : elements(parts.get("xl/worksheets/sheet" + sheet + ".xml"), "row")) {
            var cells = new LinkedHashMap<Integer, Object>();
            var nodes = row.getElementsByTagName("c");
            for (int i = 0; i < nodes.getLength(); i++) {
                var cell = (Element) nodes.item(i);
                var value = cell.getElementsByTagName("v");
                if (value.getLength() > 0) {
                    var text = value.item(0).getTextContent();
                    cells.put(
                            cell.getAttribute("r").charAt(0) - 'A',
                            cell.getAttribute("t").equals("s")
                                    ? strings.get(Integer.parseInt(text))
                                    : (Object) Double.valueOf(text));
                }
            }
            if (!cells.isEmpty()) {
                rows.add(cells);
            }
        }
        return rows;
    }

    private static List<Element> elements(String xml, String name) {
        try {
            var nodes = DocumentBuilderFactory.newInstance()
                    .newDocumentBuilder()
                    .parse(new java.io.ByteArrayInputStream(xml.getBytes(StandardCharsets.UTF_8)))
                    .getElementsByTagName(name);
            var elements = new ArrayList<Element>();
            for (int i = 0; i < nodes.getLength(); i++) {
                elements.add((Element) nodes.item(i));
            }
            return elements;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    /** Lecture par le répertoire central : la lecture en flux refuse les entrées écrites par fastexcel. */
    private static Map<String, String> unzip(byte[] bytes) {
        try {
            var file = Files.createTempFile("rapport", ".xlsx");
            try {
                Files.write(file, bytes);
                var parts = new LinkedHashMap<String, String>();
                try (var zip = new ZipFile(file.toFile())) {
                    for (var entry : java.util.Collections.list(zip.entries())) {
                        parts.put(
                                entry.getName(),
                                new String(zip.getInputStream(entry).readAllBytes(), StandardCharsets.UTF_8));
                    }
                }
                return parts;
            } finally {
                Files.delete(file);
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
