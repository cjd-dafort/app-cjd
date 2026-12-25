package mr.cjd.site.reports.infra;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.font.LineBreakMeasurer;
import java.awt.font.TextLayout;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import javax.imageio.ImageIO;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.PrintFonts;
import mr.cjd.site.common.PrintText;
import mr.cjd.site.common.PrintText.Align;
import mr.cjd.site.common.PrintText.Style;
import mr.cjd.site.reports.domain.GrantReport;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Rapport d'une subvention en PDF (SPEC 015.1, US4-1, R-05) : pages A4 dessinées en Java2D, car PDFBox seul ne met pas
 * l'arabe en forme. Le texte n'est pas sélectionnable ; les mêmes données sont à l'écran et dans le classeur. Ni
 * bénéficiaire, ni auteur de saisie, ni fichier de justificatif (FR-010).
 */
@Component
public class GrantReportPdf {

    /** Tout ce que le rapport imprime ; les logos sont {@code null} s'ils manquent. */
    public record Print(GrantReport report, String club, byte[] clubLogo, byte[] partnerLogo, LocalDate printedOn) {}

    private interface Painter {
        void paint(Graphics2D g, double top);
    }

    /**
     * Élément de hauteur connue. {@code keepWithNext} : jamais seul en bas d'une page ; {@code repeated} : en-tête de
     * tableau à redessiner si l'élément commence une nouvelle page.
     */
    private record Block(double height, boolean keepWithNext, Block repeated, Painter painter) {}

    private record Column(String title, double width, Align align) {}

    private static final Logger LOG = LoggerFactory.getLogger(GrantReportPdf.class);

    private static final int DPI = 200;
    private static final double SCALE = DPI / 254.0;
    /** Page A4 en dixièmes de millimètre. */
    private static final int WIDTH = 2100;

    private static final int HEIGHT = 2970;
    private static final double LEFT = 150;
    private static final double INNER = WIDTH - 2 * LEFT;
    private static final double TOP = 150;
    private static final double BOTTOM = HEIGHT - 200;
    private static final double LOGO = 200;
    private static final double VALUE = 480;
    private static final double GAP = 20;

    private static final Color INK = new Color(0x0B1B33);
    private static final Color NAVY = new Color(0x0A2A5E);
    private static final Color GRAY = new Color(0x475467);
    private static final Color LINE = new Color(0xE4E0D4);
    private static final Color ERROR = new Color(0xB42318);

    private static final DateTimeFormatter LONG_DATE = DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.FRANCE);
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final PrintFonts fonts;

    GrantReportPdf(PrintFonts fonts) {
        this.fonts = fonts;
    }

    public byte[] render(Print print) {
        var size = new PDRectangle(WIDTH / 254f * 72f, HEIGHT / 254f * 72f);
        var grant = print.report().grant().grant();
        try (var document = new PDDocument()) {
            document.getDocumentInformation()
                    .setTitle("Rapport de subvention · "
                            + print.report().grant().funderName() + " · " + grant.getTitle());
            document.getDocumentCatalog().setLanguage("fr");
            // Une seule image en mémoire, redessinée pour chaque page.
            var image = new BufferedImage(
                    (int) Math.round(WIDTH * SCALE), (int) Math.round(HEIGHT * SCALE), BufferedImage.TYPE_INT_RGB);
            var g = image.createGraphics();
            try {
                g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
                g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
                g.setRenderingHint(RenderingHints.KEY_FRACTIONALMETRICS, RenderingHints.VALUE_FRACTIONALMETRICS_ON);
                g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
                g.scale(SCALE, SCALE);
                var pages = paginate(blocks(g, print));
                for (int i = 0; i < pages.size(); i++) {
                    drawPage(g, pages.get(i), i + 1, pages.size());
                    var page = new PDPage(size);
                    document.addPage(page);
                    try (var content = new PDPageContentStream(document, page)) {
                        content.drawImage(
                                LosslessFactory.createFromImage(document, image),
                                0,
                                0,
                                size.getWidth(),
                                size.getHeight());
                    }
                }
            } finally {
                g.dispose();
            }
            var out = new ByteArrayOutputStream();
            document.save(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** « 1er septembre 2026 », « 31 août 2027 ». */
    static String longDate(LocalDate date) {
        var text = LONG_DATE.format(date);
        return date.getDayOfMonth() == 1 ? "1er" + text.substring(1) : text;
    }

    private void drawPage(Graphics2D g, List<Block> blocks, int number, int count) {
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, WIDTH, HEIGHT);
        double y = TOP;
        for (var block : blocks) {
            block.painter().paint(g, y);
            y += block.height();
        }
        PrintText.line(g, "Page " + number + " / " + count, style(26, 400, GRAY), LEFT, HEIGHT - 130, INNER, Align.END);
    }

    private static List<List<Block>> paginate(List<Block> blocks) {
        var pages = new ArrayList<List<Block>>();
        var page = new ArrayList<Block>();
        double y = TOP;
        for (int i = 0; i < blocks.size(); i++) {
            var block = blocks.get(i);
            double needed = block.height();
            for (int next = i; blocks.get(next).keepWithNext() && next + 1 < blocks.size(); next++) {
                needed += blocks.get(next + 1).height();
            }
            if (!page.isEmpty() && y + needed > BOTTOM) {
                pages.add(page);
                page = new ArrayList<>();
                y = TOP;
                if (block.repeated() != null) {
                    page.add(block.repeated());
                    y += block.repeated().height();
                }
            }
            page.add(block);
            y += block.height();
        }
        pages.add(page);
        return pages;
    }

    private List<Block> blocks(Graphics2D g, Print print) {
        var report = print.report();
        var grant = report.grant().grant();
        var figures = report.grant().figures();
        var blocks = new ArrayList<Block>();
        blocks.add(heading(g, print));

        blocks.add(info(g, "Bailleur", print.report().grant().funderName()));
        blocks.add(info(g, "Objet", grant.getTitle()));
        if (grant.getTitleAr() != null) {
            blocks.add(info(g, "Objet (arabe)", grant.getTitleAr()));
        }
        blocks.add(info(g, "Période", "du " + longDate(grant.getStartDate()) + " au " + longDate(grant.getEndDate())));
        blocks.add(info(g, "Statut", grant.getStatus().label()));
        if (grant.getAgreementReference() != null) {
            blocks.add(info(g, "Convention", grant.getAgreementReference()));
        }

        blocks.add(figures(report));
        if (figures.receivedOverrun() > 0) {
            blocks.add(warning("Dépenses supérieures au montant reçu : " + mru(figures.receivedOverrun())));
        }
        if (figures.overrun() > 0) {
            blocks.add(warning("Dépenses supérieures au montant accordé : " + mru(figures.overrun())));
        }

        if (report.transactions().stream().anyMatch(t -> !t.counted())) {
            blocks.add(
                    note("Seules les opérations validées sont comptées ; les autres sont listées avec leur statut."));
        }

        transactions(g, blocks, report, "INCOME", "Recettes reçues", figures.received());
        transactions(g, blocks, report, "EXPENSE", "Dépenses financées", figures.spent());
        categories(g, blocks, report);
        return blocks;
    }

    private Block heading(Graphics2D g, Print print) {
        var clubLogo = image(print.clubLogo());
        var partnerLogo = image(print.partnerLogo());
        double clubLeft = clubLogo == null ? LEFT : LEFT + LOGO + 30;
        double clubWidth = WIDTH - LEFT - clubLeft - (partnerLogo == null ? 0 : LOGO + 30);
        var club = lines(g, print.club(), style(42, 600, INK), clubWidth);
        return new Block(500, false, null, (page, top) -> {
            drawLogo(page, clubLogo, LEFT, top);
            drawLogo(page, partnerLogo, WIDTH - LEFT - LOGO, top);
            drawLines(page, club, style(42, 600, INK), clubLeft, top + 40, clubWidth, Align.START);
            PrintText.line(
                    page,
                    "Rapport de subvention",
                    new Style(fonts.heading, fonts.heading, 80f, NAVY, 1.1, 0f),
                    LEFT,
                    top + 260,
                    INNER,
                    Align.START);
            PrintText.line(
                    page,
                    "Établi le " + longDate(print.printedOn()),
                    style(30, 400, GRAY),
                    LEFT,
                    top + 370,
                    INNER,
                    Align.START);
        });
    }

    /** Logo réduit dans son carré ; absent ou illisible : rien, le nom est déjà imprimé (R-06). */
    private static BufferedImage image(byte[] content) {
        if (content == null) {
            return null;
        }
        try {
            return ImageIO.read(new ByteArrayInputStream(content));
        } catch (IOException | RuntimeException e) {
            LOG.warn("Logo illisible, ignoré dans le rapport de subvention", e);
            return null;
        }
    }

    private static void drawLogo(Graphics2D g, BufferedImage logo, double x, double y) {
        if (logo == null) {
            return;
        }
        double ratio = Math.min(LOGO / logo.getWidth(), LOGO / logo.getHeight());
        g.drawImage(
                logo,
                (int) x,
                (int) y,
                (int) Math.round(logo.getWidth() * ratio),
                (int) Math.round(logo.getHeight() * ratio),
                null);
    }

    private Block info(Graphics2D g, String label, String value) {
        var style = style(34, 600, INK);
        double width = WIDTH - LEFT - VALUE;
        var text = lines(g, value, style, width);
        return new Block(36 + height(text, style), false, null, (page, top) -> {
            rule(page, top);
            PrintText.line(page, label, style(32, 400, GRAY), LEFT, top + 19, VALUE - LEFT, Align.START);
            drawLines(page, text, style, VALUE, top + 18, width, Align.START);
        });
    }

    /** Les quatre chiffres de la fiche, puis la part dépensée et le montant à recevoir. */
    private Block figures(GrantReport report) {
        var figures = report.grant().figures();
        var titles = List.of("Accordé", "Reçu", "Dépensé", "Reste");
        var values = List.of(
                report.grant().grant().getGrantedAmount(), figures.received(), figures.spent(), figures.remaining());
        return new Block(330, false, null, (g, top) -> {
            rule(g, top);
            double column = INNER / titles.size();
            for (int i = 0; i < titles.size(); i++) {
                double x = LEFT + i * column;
                PrintText.line(g, titles.get(i), style(30, 400, GRAY), x, top + 50, column - GAP, Align.START);
                var style = style(48, 700, values.get(i) < 0 ? ERROR : NAVY);
                var fitted = PrintText.fitName(g, mru(values.get(i)), style, column - GAP, 1, 20f);
                PrintText.line(g, mru(values.get(i)), fitted, x, top + 95, column - GAP, Align.START);
            }
            PrintText.line(
                    g,
                    figures.spentShare() + "\u00a0% du reçu dépensé · À recevoir : " + mru(figures.toReceive()),
                    style(32, 600, INK),
                    LEFT,
                    top + 205,
                    INNER,
                    Align.START);
        });
    }

    private Block warning(String text) {
        return new Block(
                60,
                false,
                null,
                (g, top) -> PrintText.line(g, text, style(32, 600, ERROR), LEFT, top - 40, INNER, Align.START));
    }

    private Block note(String text) {
        return new Block(
                60,
                false,
                null,
                (g, top) -> PrintText.line(g, text, style(26, 400, GRAY), LEFT, top + 10, INNER, Align.START));
    }

    private void transactions(
            Graphics2D g, List<Block> blocks, GrantReport report, String type, String title, long total) {
        boolean expense = "EXPENSE".equals(type);
        var columns = new ArrayList<Column>();
        columns.add(new Column("Date", 210, Align.START));
        columns.add(new Column("Libellé", expense ? 610 : 830, Align.START));
        columns.add(new Column("Catégorie", 310, Align.START));
        if (expense) {
            columns.add(new Column("Justificatif", 220, Align.START));
        }
        columns.add(new Column("Statut", 170, Align.START));
        columns.add(new Column("Montant", 280, Align.END));

        var rows = report.transactions().stream()
                .filter(t -> type.equals(t.type()))
                .toList();
        blocks.add(sectionTitle(title + " · " + rows.size()));
        if (rows.isEmpty()) {
            blocks.add(note(expense ? "Aucune dépense rattachée." : "Aucune recette rattachée."));
            return;
        }
        var header = header(columns);
        blocks.add(header);
        for (var t : rows) {
            var cells = new ArrayList<String>();
            cells.add(DATE.format(t.date()));
            cells.add(t.label());
            cells.add(t.category());
            if (expense) {
                cells.add(t.receiptNumber() == null ? GrantReportLabels.NO_RECEIPT : t.receiptNumber());
            }
            cells.add(GrantReportLabels.status(t.status()));
            cells.add(mru(t.amount()));
            blocks.add(row(g, columns, cells, style(28, 400, t.counted() ? INK : GRAY), header));
        }
        blocks.add(total(expense ? "Total des dépenses validées" : "Total des recettes validées", total, header));
    }

    private void categories(Graphics2D g, List<Block> blocks, GrantReport report) {
        if (report.byCategory().isEmpty()) {
            return;
        }
        var columns = List.of(
                new Column("Catégorie", 1200, Align.START),
                new Column("Part", 200, Align.END),
                new Column("Montant", 400, Align.END));
        blocks.add(sectionTitle("Dépenses par catégorie"));
        var header = header(columns);
        blocks.add(header);
        for (var line : report.byCategory()) {
            blocks.add(row(
                    g,
                    columns,
                    List.of(line.label(), line.percent() + "\u00a0%", mru(line.amount())),
                    style(28, 400, INK),
                    header));
        }
        blocks.add(total("Total", report.grant().figures().spent(), header));
    }

    private Block sectionTitle(String title) {
        return new Block(
                120,
                true,
                null,
                (g, top) -> PrintText.line(g, title, style(42, 700, NAVY), LEFT, top + 45, INNER, Align.START));
    }

    private Block header(List<Column> columns) {
        return new Block(56, true, null, (g, top) -> {
            double x = LEFT;
            for (var column : columns) {
                PrintText.line(
                        g,
                        column.title(),
                        style(26, 600, GRAY),
                        x,
                        top + 10,
                        column.width() - (column.align() == Align.END ? 0 : GAP),
                        column.align());
                x += column.width();
            }
        });
    }

    private Block row(Graphics2D g, List<Column> columns, List<String> cells, Style style, Block header) {
        var texts = new ArrayList<List<TextLayout>>();
        double height = 0;
        for (int i = 0; i < columns.size(); i++) {
            var text = lines(g, cells.get(i), style, columns.get(i).width() - GAP);
            texts.add(text);
            height = Math.max(height, height(text, style));
        }
        return new Block(height + 28, false, header, (page, top) -> {
            rule(page, top);
            double x = LEFT;
            for (int i = 0; i < columns.size(); i++) {
                var column = columns.get(i);
                double width = column.width() - (column.align() == Align.END ? 0 : GAP);
                drawLines(page, texts.get(i), style, x, top + 14, width, column.align());
                x += column.width();
            }
        });
    }

    private Block total(String label, long amount, Block header) {
        return new Block(70, false, header, (g, top) -> {
            rule(g, top);
            PrintText.line(g, label, style(30, 700, INK), LEFT, top + 14, INNER, Align.START);
            PrintText.line(g, mru(amount), style(30, 700, INK), LEFT, top + 14, INNER, Align.END);
        });
    }

    private static void rule(Graphics2D g, double y) {
        g.setColor(LINE);
        g.fillRect((int) LEFT, (int) y, (int) INNER, 3);
    }

    /**
     * Lignes d'un texte, dans le sens de sa première lettre ; coupe aux espaces, et dans un mot seulement s'il est plus
     * large que la colonne (il recouvrirait la suivante).
     */
    private static List<TextLayout> lines(Graphics2D g, String text, Style style, double width) {
        if (text == null || text.isEmpty()) {
            return List.of();
        }
        boolean rtl = text.codePoints().filter(Character::isLetter).limit(1).anyMatch(PrintText::isArabic);
        var characters = PrintText.attributed(text, style, rtl).getIterator();
        var measurer = new LineBreakMeasurer(characters, g.getFontRenderContext());
        var lines = new ArrayList<TextLayout>();
        while (measurer.getPosition() < characters.getEndIndex()) {
            lines.add(measurer.nextLayout((float) width));
        }
        return lines;
    }

    private static double height(List<TextLayout> lines, Style style) {
        return lines.size() * style.lineHeight() * style.size();
    }

    private static void drawLines(
            Graphics2D g, List<TextLayout> lines, Style style, double x, double top, double width, Align align) {
        g.setColor(style.color());
        for (int i = 0; i < lines.size(); i++) {
            var line = lines.get(i);
            double left = align == Align.END ? x + width - line.getVisibleAdvance() : x;
            double lineTop = top + i * style.lineHeight() * style.size();
            line.draw(g, (float) left, (float) PrintText.baseline(line, style, lineTop));
        }
    }

    private static String mru(long amount) {
        return ActivityChange.money(amount);
    }

    private Style style(float size, int weight, Color color) {
        return new Style(fonts.latin(weight), fonts.arabic(weight), size, color, 1.35, 0f);
    }
}
