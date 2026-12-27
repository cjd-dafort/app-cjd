package mr.cjd.site.common;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import mr.cjd.site.common.listing.ListExport;
import mr.cjd.site.common.listing.ListExport.Column;
import mr.cjd.site.common.listing.ListExport.Type;
import mr.cjd.site.common.listing.ListPdf;
import mr.cjd.site.common.listing.ListWorkbook;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

/** SPEC 011.2, R-08 : classeur et PDF communs à toutes les listes. */
@SpringBootTest(classes = {ListPdf.class, PrintFonts.class})
class ListExportTests {

    @Autowired
    ListPdf pdf;

    private static ListExport export(List<List<Object>> rows) {
        return new ListExport(
                "Opérations",
                "Sous-titre",
                List.of(
                        new Column("Date", 12, Type.DATE),
                        new Column("Libellé", 40, Type.TEXT),
                        new Column("Montant", 14, Type.NUMBER)),
                rows);
    }

    private static List<Object> row(String label) {
        return Arrays.asList(LocalDate.of(2026, 9, 5), label, -12500L);
    }

    private static String text(byte[] file) throws IOException {
        try (var document = Loader.loadPDF(file)) {
            return new PDFTextStripper().getText(document).replace('\u00a0', ' ');
        }
    }

    @Test
    @DisplayName("Classeur : nombres et dates typés, texte jamais interprété comme formule")
    void workbookKeepsTypes() throws IOException {
        var xml = WorkbookText.of(ListWorkbook.write(export(List.of(row("=1+1"), Arrays.asList(null, null, 3L)))));
        assertThat(xml)
                .contains("=1+1")
                .doesNotContain("<f>")
                .contains("<v>-12500</v>")
                .contains("dd/mm/yyyy");
    }

    @Test
    @DisplayName("PDF : en-tête répété et pages numérotées")
    void pdfRepeatsTheHeader() throws IOException {
        var file = pdf.write(export(Collections.nCopies(90, row("Achat de cahiers"))));
        try (var document = Loader.loadPDF(file)) {
            int pages = document.getNumberOfPages();
            assertThat(pages).isGreaterThan(2);
            var stripper = new PDFTextStripper();
            for (int page = 1; page <= pages; page++) {
                stripper.setStartPage(page);
                stripper.setEndPage(page);
                assertThat(stripper.getText(document)).contains("Libellé").contains("Page " + page + " sur " + pages);
            }
        }
        assertThat(text(file)).contains("05/09/2026").contains("-12 500");
    }

    @Test
    @DisplayName("PDF : arabe et caractères sans glyphe n'interrompent pas l'export")
    void pdfAcceptsAnyText() throws IOException {
        var text = text(pdf.write(export(List.of(
                row("تبرع للمدرسة"),
                row("Don 🎉 中文"),
                row("ligne\nsuivante"),
                row("mot".repeat(60)),
                row("Dépense fictive, effort"),
                row("Fin")))));
        assertThat(text).contains("Fin").contains("ligne suivante").contains("Dépense fictive, effort");
    }

    @Test
    @DisplayName("10 000 lignes dans les deux formats")
    void handlesTheMaximum() throws IOException {
        var export = export(Collections.nCopies(ListExport.MAX_ROWS, row("Achat de cahiers pour l'école")));
        assertThat(ListWorkbook.write(export)).isNotEmpty();
        // L'arabe est tracé en contours : c'est le cas le plus lourd.
        var arabic =
                pdf.write(export(Collections.nCopies(ListExport.MAX_ROWS, row("شراء دفاتر وأقلام لتلاميذ المدرسة"))));
        assertThat(arabic).hasSizeLessThan(100_000_000);
        try (var document = Loader.loadPDF(pdf.write(export))) {
            assertThat(document.getNumberOfPages()).isGreaterThan(200);
        }
    }
}
