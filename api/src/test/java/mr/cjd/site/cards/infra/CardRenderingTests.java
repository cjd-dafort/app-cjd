package mr.cjd.site.cards.infra;

import static org.assertj.core.api.Assertions.assertThat;

import com.google.zxing.BinaryBitmap;
import com.google.zxing.RGBLuminanceSource;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.Collections;
import javax.imageio.ImageIO;
import mr.cjd.site.cards.domain.CardPrint;
import mr.cjd.site.cards.domain.ClubIdentity;
import mr.cjd.site.cards.infra.CardRenderer.Edge;
import mr.cjd.site.common.PrintFonts;
import mr.cjd.site.common.PrintText;
import mr.cjd.site.common.PrintText.Style;
import org.apache.pdfbox.Loader;
import org.junit.jupiter.api.Test;

/** SPEC 021, T015 : PDF d'une carte, image, QR décodé, nom long, données manquantes. */
class CardRenderingTests {

    private static final PrintFonts FONTS = new PrintFonts();
    private final CardRenderer renderer = new CardRenderer(FONTS);
    private final CardPdf files = new CardPdf(renderer);

    static CardPrint card(String name) {
        return new CardPrint(
                name,
                "Bureau",
                "CJD-0003",
                "2026-2027",
                LocalDate.of(2027, 8, 31),
                "K7QF3M9PX2TA",
                "https://cjd.example.test/v/K7QF3M9PX2TA",
                null);
    }

    static ClubIdentity club() {
        return new ClubIdentity(
                "Club des Jeunes de Dafort",
                "نادي شباب دافورت",
                ClubIdentity.MISSING,
                ClubIdentity.MISSING,
                "cjd.example.test",
                null);
    }

    @Test
    void cardPdfHasRectoAndVersoWithBleed() throws Exception {
        var pdf = files.cardPdf(card("Salou Camara"), club());
        try (var document = Loader.loadPDF(pdf)) {
            assertThat(document.getNumberOfPages()).isEqualTo(2);
            var box = document.getPage(0).getMediaBox();
            assertThat(box.getWidth() / CardPdf.MM).isCloseTo(89.6f, org.assertj.core.data.Offset.offset(0.05f));
            assertThat(box.getHeight() / CardPdf.MM).isCloseTo(58f, org.assertj.core.data.Offset.offset(0.05f));
        }
    }

    @Test
    void pngStacksRectoAboveVersoAndQrHoldsOnlyTheUrl() throws Exception {
        var png = files.cardPng(card("Salou Camara"), club());
        var image = ImageIO.read(new ByteArrayInputStream(png));
        assertThat(image.getHeight()).isGreaterThan(image.getWidth());
        Files.createDirectories(Path.of("target"));
        Files.write(Path.of("target/card-preview.png"), png);

        var recto = renderer.recto(card("Salou Camara"), club(), 600, Edge.BLEED);
        // Zone du QR : carré blanc de 220 unités en (596, 130), décalé du fond perdu.
        double k = 600 / 254.0;
        var qr = recto.getSubimage(
                (int) ((596 + CardRenderer.BLEED - 20) * k),
                (int) ((130 + CardRenderer.BLEED - 20) * k),
                (int) (260 * k),
                (int) (260 * k));
        assertThat(decode(qr)).isEqualTo("https://cjd.example.test/v/K7QF3M9PX2TA");
    }

    @Test
    void longNameKeepsWordsWholeOnTwoLinesAtMost() {
        var image = new BufferedImage(10, 10, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = image.createGraphics();
        var style = new Style(FONTS.heading, FONTS.heading, 40f, java.awt.Color.WHITE, 1.08, 0f);
        var name = "Mohamed Lemine Abdallahi Ould Sidi Mohamed Vall";
        var fitted = PrintText.fitName(g, name, style, 315, 2, 22f);
        var lines = PrintText.wrap(g, name, fitted, 315, false);
        assertThat(fitted.size()).isLessThan(40f);
        assertThat(lines).hasSizeLessThanOrEqualTo(2);
        int chars = lines.stream().mapToInt(l -> l.getCharacterCount()).sum();
        assertThat(chars).isEqualTo(name.length());
        g.dispose();
    }

    @Test
    void initialsReplaceAMissingPhoto() {
        assertThat(card("Aminata Sow").initials()).isEqualTo("AS");
        assertThat(card("Mohamed Lemine Ould Sidi").initials()).isEqualTo("MS");
        assertThat(card("Salou").initials()).isEqualTo("S");
    }

    @Test
    void sheetOfTwelveCardsHasFourPages() throws Exception {
        var pdf = files.sheetPdf(Collections.nCopies(12, card("Aminata Sow")), club());
        try (var document = Loader.loadPDF(pdf)) {
            assertThat(document.getNumberOfPages()).isEqualTo(4);
        }
    }

    static String decode(BufferedImage image) throws Exception {
        int w = image.getWidth();
        int h = image.getHeight();
        var pixels = image.getRGB(0, 0, w, h, null, 0, w);
        var bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(w, h, pixels)));
        return new QRCodeReader()
                .decode(bitmap, java.util.Map.of(com.google.zxing.DecodeHintType.TRY_HARDER, true))
                .getText();
    }
}
