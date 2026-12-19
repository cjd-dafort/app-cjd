package mr.cjd.site.members.infra;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import javax.imageio.ImageIO;
import mr.cjd.site.cashbook.api.FiscalYear;
import mr.cjd.site.common.Language;
import mr.cjd.site.common.PrintFonts;
import mr.cjd.site.common.PrintText;
import mr.cjd.site.common.PrintText.Align;
import mr.cjd.site.common.PrintText.Style;
import mr.cjd.site.members.domain.AmountInWords;
import mr.cjd.site.members.domain.DueMessages;
import mr.cjd.site.members.domain.DueReceiptService;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.springframework.stereotype.Component;

/**
 * Reçu de cotisation en PDF (FR-009, R-08) : une page A5 dessinée en Java2D, car PDFBox seul ne met pas en forme un nom
 * arabe. Le texte n'est pas sélectionnable ; les mêmes informations sont à l'écran. Régénéré à chaque demande.
 */
@Component
public class DueReceiptPdf {

    private static final int DPI = 200;
    /** Page A5 en dixièmes de millimètre. */
    private static final int WIDTH = 1480;

    private static final int HEIGHT = 2100;
    private static final double LEFT = 120;
    private static final double INNER = WIDTH - 2 * LEFT;
    private static final double VALUE = 470;

    private static final Color INK = new Color(0x0B1B33);
    private static final Color NAVY = new Color(0x0A2A5E);
    private static final Color GRAY = new Color(0x475467);
    private static final Color LINE = new Color(0xE4E0D4);
    private static final Color ERROR = new Color(0xB42318);

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.FRANCE);

    private final PrintFonts fonts;

    DueReceiptPdf(PrintFonts fonts) {
        this.fonts = fonts;
    }

    public byte[] render(DueReceiptService.Print receipt) {
        var size = new PDRectangle(WIDTH / 254f * 72f, HEIGHT / 254f * 72f);
        try (var document = new PDDocument()) {
            document.getDocumentInformation().setTitle("Reçu " + receipt.number());
            document.getDocumentCatalog().setLanguage("fr");
            var page = new PDPage(size);
            document.addPage(page);
            try (var content = new PDPageContentStream(document, page)) {
                content.drawImage(
                        LosslessFactory.createFromImage(document, image(receipt)),
                        0,
                        0,
                        size.getWidth(),
                        size.getHeight());
            }
            var out = new ByteArrayOutputStream();
            document.save(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private BufferedImage image(DueReceiptService.Print receipt) throws IOException {
        double scale = DPI / 254.0;
        var image = new BufferedImage(
                (int) Math.round(WIDTH * scale), (int) Math.round(HEIGHT * scale), BufferedImage.TYPE_INT_RGB);
        var g = image.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_FRACTIONALMETRICS, RenderingHints.VALUE_FRACTIONALMETRICS_ON);
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.scale(scale, scale);
            g.setColor(Color.WHITE);
            g.fillRect(0, 0, WIDTH, HEIGHT);
            draw(g, receipt);
        } finally {
            g.dispose();
        }
        return image;
    }

    private void draw(Graphics2D g, DueReceiptService.Print receipt) throws IOException {
        double clubLeft = LEFT;
        if (receipt.logo() != null) {
            var logo = ImageIO.read(new ByteArrayInputStream(receipt.logo()));
            if (logo != null) {
                double ratio = Math.min(160.0 / logo.getWidth(), 160.0 / logo.getHeight());
                g.drawImage(
                        logo,
                        (int) LEFT,
                        110,
                        (int) Math.round(logo.getWidth() * ratio),
                        (int) Math.round(logo.getHeight() * ratio),
                        null);
                clubLeft = LEFT + 200;
            }
        }
        PrintText.paragraph(
                g, receipt.club(), style(44, 600, INK), clubLeft, 130, WIDTH - LEFT - clubLeft, Align.START, false);

        PrintText.line(
                g,
                "Reçu de cotisation",
                new Style(fonts.heading, fonts.heading, 84f, NAVY, 1.1, 0f),
                LEFT,
                340,
                INNER,
                Align.START);
        PrintText.line(g, "N° " + receipt.number(), style(44, 600, INK), LEFT, 450, INNER, Align.START);
        if (receipt.cancelled()) {
            g.setColor(ERROR);
            g.setStroke(new java.awt.BasicStroke(6));
            g.drawRoundRect(WIDTH - (int) LEFT - 330, 430, 330, 100, 24, 24);
            PrintText.line(g, "ANNULÉ", style(54, 700, ERROR), WIDTH - LEFT - 330, 447, 330, Align.CENTER);
        }

        double y = 590;
        y = row(g, y, "Reçu de", receipt.member());
        y = row(g, y, "Montant", DueMessages.mru(receipt.amount()));
        y = row(g, y, "En lettres", AmountInWords.of(receipt.amount()) + " MRU");
        y = row(g, y, "Date du paiement", DATE.format(receipt.paidOn()));
        y = row(g, y, "Compte", receipt.account());
        y = row(g, y, "Exercice", new FiscalYear(receipt.fiscalYear()).label());

        rule(g, y);
        PrintText.line(g, "Mois couverts", style(40, 600, INK), LEFT, y + 34, INNER, Align.START);
        months(g, receipt, y + 110);
    }

    /** Deux colonnes : douze mois tiennent sur six lignes. */
    private void months(Graphics2D g, DueReceiptService.Print receipt, double top) {
        double column = (INNER - 80) / 2;
        int rows = (receipt.months().size() + 1) / 2;
        for (int i = 0; i < receipt.months().size(); i++) {
            var part = receipt.months().get(i);
            double x = LEFT + (i / rows) * (column + 80);
            double y = top + (i % rows) * 66;
            PrintText.line(
                    g,
                    DueMessages.months(Language.FR, receipt.fiscalYear(), List.of(part.month())),
                    style(34, 400, INK),
                    x,
                    y,
                    column,
                    Align.START);
            PrintText.line(g, DueMessages.mru(part.amount()), style(34, 600, INK), x, y, column, Align.END);
        }
    }

    /** Libellé à gauche, valeur à droite du libellé ; renvoie le haut de la ligne suivante. */
    private double row(Graphics2D g, double y, String label, String value) {
        rule(g, y);
        PrintText.line(g, label, style(34, 400, GRAY), LEFT, y + 26, VALUE - LEFT, Align.START);
        // Sens donné par la première lettre : « Moussa محمد » reste de gauche à droite.
        boolean rtl = value.codePoints().filter(Character::isLetter).limit(1).anyMatch(PrintText::isArabic);
        double width = WIDTH - LEFT - VALUE;
        var fitted = PrintText.fitName(g, value, style(38, 600, INK), width, 3, 24f);
        int lines = PrintText.paragraph(g, value, fitted, VALUE, y + 22, width, Align.START, rtl);
        return y + 44 + lines * fitted.lineHeight() * fitted.size();
    }

    private static void rule(Graphics2D g, double y) {
        g.setColor(LINE);
        g.fillRect((int) LEFT, (int) y, (int) INNER, 3);
    }

    private Style style(float size, int weight, Color color) {
        return new Style(fonts.latin(weight), fonts.arabic(weight), size, color, 1.35, 0f);
    }
}
