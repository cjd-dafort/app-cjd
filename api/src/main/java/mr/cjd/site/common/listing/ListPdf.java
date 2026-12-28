package mr.cjd.site.common.listing;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.font.TextLayout;
import java.awt.geom.AffineTransform;
import java.awt.geom.PathIterator;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.common.PrintFonts;
import mr.cjd.site.common.PrintText;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Liste à imprimer (SPEC 011.2, R-08) : A4 paysage, en-tête de colonnes répété, pages numérotées. Le texte latin est du
 * vrai texte ; une ligne qui contient de l'arabe, ou un caractère absent de la police, est tracée en contours par
 * Java2D, qui met l'arabe en forme (PDFBox seul ne le fait pas).
 */
@Component
public class ListPdf {

    private static final PDRectangle PAGE = new PDRectangle(PDRectangle.A4.getHeight(), PDRectangle.A4.getWidth());
    private static final float MARGIN = 34;
    private static final float INNER = PAGE.getWidth() - 2 * MARGIN;
    private static final float BOTTOM = MARGIN + 16;
    private static final float PADDING = 4;
    private static final float SIZE = 8.5f;
    private static final float LEADING = 11;
    private static final Color INK = new Color(0x0B1B33);
    private static final Color GRAY = new Color(0x475467);
    private static final Color LINE = new Color(0xE4E0D4);
    private static final Color HEAD = new Color(0xF4F2EC);
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    /** Un document entier tient en mémoire : un seul à la fois, les autres attendent leur tour. */
    private final Semaphore turn = new Semaphore(1, true);

    private final PrintFonts fonts;

    ListPdf(PrintFonts fonts) {
        this.fonts = fonts;
    }

    public byte[] write(ListExport export) {
        try {
            if (!turn.tryAcquire(30, TimeUnit.SECONDS)) {
                throw busy();
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw busy();
        }
        try {
            return render(export);
        } finally {
            turn.release();
        }
    }

    private static ApiError busy() {
        return new ApiError(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Export occupé",
                "D'autres exports PDF sont en cours : réessayez dans un instant.");
    }

    private byte[] render(ListExport export) {
        try (var document = new PDDocument()) {
            document.getDocumentInformation().setTitle(export.title());
            document.getDocumentCatalog().setLanguage("fr");
            new Writer(document, export).write();
            var out = new ByteArrayOutputStream();
            document.save(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Une ligne de texte prête à poser : du vrai texte, ou {@code null} quand il faut la tracer. */
    private record Line(String text, TextLayout layout) {}

    private final class Writer {

        private final PDDocument document;
        private final ListExport export;
        private final PDFont regular;
        private final PDFont bold;
        private final Graphics2D metrics;
        private final float[] widths;
        private PDPageContentStream content;
        private float y;

        Writer(PDDocument document, ListExport export) throws IOException {
            this.document = document;
            this.export = export;
            this.regular = font("readex-pro-400-normal.ttf");
            this.bold = font("readex-pro-600-normal.ttf");
            this.metrics = new BufferedImage(1, 1, BufferedImage.TYPE_INT_RGB).createGraphics();
            metrics.setRenderingHint(RenderingHints.KEY_FRACTIONALMETRICS, RenderingHints.VALUE_FRACTIONALMETRICS_ON);
            double total = export.columns().stream()
                    .mapToDouble(ListExport.Column::width)
                    .sum();
            this.widths = new float[export.columns().size()];
            for (int i = 0; i < widths.length; i++) {
                widths[i] = (float) (export.columns().get(i).width() / total * INNER);
            }
        }

        private PDFont font(String file) throws IOException {
            try (var in = PrintFonts.class.getResourceAsStream("/fonts/cards/" + file)) {
                return PDType0Font.load(document, in, true);
            }
        }

        void write() throws IOException {
            try {
                newPage();
                text(export.title(), 600, 15, INK, MARGIN, y - 14);
                y -= 24;
                for (var line : wrap(export.subtitle(), 400, 9, INNER)) {
                    draw(line, 400, 9, GRAY, MARGIN, y - 9);
                    y -= 13;
                }
                y -= 6;
                header();
                for (var row : export.rows()) {
                    row(row);
                }
                content.close();
                numberPages();
            } finally {
                metrics.dispose();
            }
        }

        private void newPage() throws IOException {
            if (content != null) {
                content.close();
            }
            var page = new PDPage(PAGE);
            document.addPage(page);
            content = new PDPageContentStream(document, page);
            y = PAGE.getHeight() - MARGIN;
        }

        private void header() throws IOException {
            content.setNonStrokingColor(HEAD);
            content.addRect(MARGIN, y - 18, INNER, 18);
            content.fill();
            float x = MARGIN;
            for (int i = 0; i < widths.length; i++) {
                var column = export.columns().get(i);
                for (var line : wrap(column.label(), 600, SIZE, widths[i] - 2 * PADDING)) {
                    cell(line, 600, INK, x, y - 12, i);
                    break;
                }
                x += widths[i];
            }
            y -= 18;
        }

        private void row(List<Object> values) throws IOException {
            var cells = new ArrayList<List<Line>>();
            int lines = 1;
            for (int i = 0; i < widths.length; i++) {
                var cell = wrap(format(values.get(i)), 400, SIZE, widths[i] - 2 * PADDING);
                cells.add(cell);
                lines = Math.max(lines, cell.size());
            }
            float height = lines * LEADING + 7;
            if (y - height < BOTTOM) {
                newPage();
                header();
            }
            float x = MARGIN;
            for (int i = 0; i < widths.length; i++) {
                for (int n = 0; n < cells.get(i).size(); n++) {
                    cell(cells.get(i).get(n), 400, INK, x, y - 12 - n * LEADING, i);
                }
                x += widths[i];
            }
            y -= height;
            content.setStrokingColor(LINE);
            content.setLineWidth(0.5f);
            content.moveTo(MARGIN, y);
            content.lineTo(MARGIN + INNER, y);
            content.stroke();
        }

        /** Pose une ligne dans sa colonne, sans déborder sur la voisine ; un nombre est aligné à la fin. */
        private void cell(Line line, int weight, Color color, float x, float baseline, int column) throws IOException {
            boolean end = export.columns().get(column).type() == ListExport.Type.NUMBER;
            float start = end ? x + widths[column] - PADDING - line.layout().getVisibleAdvance() : x + PADDING;
            content.saveGraphicsState();
            content.addRect(x, baseline - LEADING, widths[column], 2 * LEADING);
            content.clip();
            draw(line, weight, SIZE, color, start, baseline);
            content.restoreGraphicsState();
        }

        private void numberPages() throws IOException {
            int count = document.getNumberOfPages();
            for (int i = 0; i < count; i++) {
                try (var footer = new PDPageContentStream(
                        document, document.getPage(i), PDPageContentStream.AppendMode.APPEND, true, true)) {
                    content = footer;
                    text("Page " + (i + 1) + " sur " + count, 400, 8, GRAY, MARGIN, MARGIN);
                }
            }
        }

        private void text(String text, int weight, float size, Color color, float x, float baseline)
                throws IOException {
            for (var line : wrap(text, weight, size, INNER)) {
                draw(line, weight, size, color, x, baseline);
                break;
            }
        }

        private void draw(Line line, int weight, float size, Color color, float x, float baseline) throws IOException {
            content.setNonStrokingColor(color);
            if (line.text() == null) {
                outline(line.layout(), x, baseline);
                return;
            }
            content.beginText();
            content.setFont(weight >= 600 ? bold : regular, size);
            content.newLineAtOffset(x, baseline);
            // Morceau par morceau : une ligature (« fi ») n'aurait pas d'équivalent texte à copier ou à chercher.
            for (var part : line.text().split("(?<=f)(?=[fijlt])")) {
                content.showText(part);
            }
            content.endText();
        }

        private void outline(TextLayout layout, float x, float baseline) throws IOException {
            var shape = layout.getOutline(new AffineTransform(1, 0, 0, -1, x, baseline));
            var p = new float[6];
            float lastX = 0;
            float lastY = 0;
            boolean drawn = false;
            for (var path = shape.getPathIterator(null); !path.isDone(); path.next()) {
                drawn = true;
                int segment = path.currentSegment(p);
                for (int i = 0; i < p.length; i++) {
                    p[i] = Math.round(p[i] * 100) / 100f; // au centième de point : invisible, fichier bien plus léger
                }
                switch (segment) {
                    case PathIterator.SEG_MOVETO -> {
                        content.moveTo(p[0], p[1]);
                        lastX = p[0];
                        lastY = p[1];
                    }
                    case PathIterator.SEG_LINETO -> {
                        content.lineTo(p[0], p[1]);
                        lastX = p[0];
                        lastY = p[1];
                    }
                    case PathIterator.SEG_QUADTO -> {
                        // Courbe quadratique (TrueType) élevée en cubique, seule forme du PDF.
                        content.curveTo(
                                Math.round(100 * (lastX + 2f / 3 * (p[0] - lastX))) / 100f,
                                Math.round(100 * (lastY + 2f / 3 * (p[1] - lastY))) / 100f,
                                Math.round(100 * (p[2] + 2f / 3 * (p[0] - p[2]))) / 100f,
                                Math.round(100 * (p[3] + 2f / 3 * (p[1] - p[3]))) / 100f,
                                p[2],
                                p[3]);
                        lastX = p[2];
                        lastY = p[3];
                    }
                    case PathIterator.SEG_CUBICTO -> {
                        content.curveTo(p[0], p[1], p[2], p[3], p[4], p[5]);
                        lastX = p[4];
                        lastY = p[5];
                    }
                    default -> content.closePath();
                }
            }
            if (drawn) {
                content.fill();
            }
        }

        private List<Line> wrap(String text, int weight, float size, float width) {
            if (text == null || text.isBlank()) {
                return List.of();
            }
            boolean rtl = text.codePoints().filter(Character::isLetter).limit(1).anyMatch(PrintText::isArabic);
            var style = new PrintText.Style(fonts.latin(weight), fonts.arabic(weight), size, INK, 1.2, 0f);
            boolean plain = text.codePoints().noneMatch(PrintText::isArabic);
            var lines = new ArrayList<Line>();
            int start = 0;
            for (var layout : PrintText.wrap(metrics, text, style, width, rtl)) {
                var part = text.substring(start, start + layout.getCharacterCount());
                start += layout.getCharacterCount();
                lines.add(new Line(plain && encodable(part, weight) ? part : null, layout));
            }
            return lines;
        }

        private boolean encodable(String text, int weight) {
            try {
                (weight >= 600 ? bold : regular).encode(text);
                return true;
            } catch (IOException | IllegalArgumentException e) {
                return false;
            }
        }
    }

    private static String format(Object value) {
        return switch (value) {
            case null -> "";
            case LocalDate date -> DATE.format(date);
            // Espaces insécables ordinaires : l'espace fine de la locale manque à la police.
            case Number number ->
                NumberFormat.getIntegerInstance(Locale.FRANCE).format(number).replace('\u202f', '\u00a0');
            case Object text -> text.toString().replaceAll("[\\p{Cntrl}]+", " ");
        };
    }
}
