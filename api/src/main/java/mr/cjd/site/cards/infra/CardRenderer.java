package mr.cjd.site.cards.infra;

import static mr.cjd.site.common.PrintText.Align.CENTER;
import static mr.cjd.site.common.PrintText.Align.END;
import static mr.cjd.site.common.PrintText.Align.START;

import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.Shape;
import java.awt.geom.Ellipse2D;
import java.awt.geom.Rectangle2D;
import java.awt.geom.RoundRectangle2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.time.format.DateTimeFormatter;
import javax.imageio.ImageIO;
import mr.cjd.site.cards.domain.CardPrint;
import mr.cjd.site.cards.domain.ClubIdentity;
import mr.cjd.site.common.PrintFonts;
import mr.cjd.site.common.PrintText;
import mr.cjd.site.common.PrintText.Style;
import org.springframework.stereotype.Component;

/**
 * Dessin du recto et du verso (FR-003, planche {@code Carte-Membre} de la maquette, 10 unités = 1 mm, carte de 856 ×
 * 540 unités). Un seul rendu sert au PDF et à l'image (FR-007, research.md R-01).
 */
@Component
public class CardRenderer {

    /** Largeur et hauteur de la carte, en unités (dixièmes de millimètre). */
    public static final double WIDTH = 856;

    public static final double HEIGHT = 540;

    /** Fond perdu de 2 mm (FR-007). */
    public static final double BLEED = 20;

    static final Color NAVY = new Color(0x0A2A5E);
    static final Color GOLD = new Color(0xF5B400);
    static final Color MUTED = new Color(0x8FA6CC);
    static final Color PAPER = new Color(0xFBFAF6);
    static final Color LINE = new Color(0xE4E0D4);
    static final Color INK = new Color(0x0B1B33);
    static final Color TEXT = new Color(0x344054);
    static final Color SOFT = new Color(0x475467);
    static final Color BLUE = new Color(0x1654A6);
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final PrintFonts fonts;

    CardRenderer(PrintFonts fonts) {
        this.fonts = fonts;
    }

    /** Bords d'une face : fond perdu (PDF d'une carte), coins arrondis (image), ou bords nets (planche A4). */
    public enum Edge {
        BLEED,
        ROUNDED,
        PLAIN
    }

    /** Face de la carte, à {@code dpi} points par pouce. */
    public BufferedImage recto(CardPrint card, ClubIdentity club, int dpi, Edge edge) {
        return face(dpi, edge, g -> drawRecto(g, card, club));
    }

    public BufferedImage verso(CardPrint card, ClubIdentity club, int dpi, Edge edge) {
        return face(dpi, edge, g -> drawVerso(g, card, club));
    }

    private interface Painter {
        void paint(Graphics2D g);
    }

    private BufferedImage face(int dpi, Edge edge, Painter painter) {
        boolean bleed = edge == Edge.BLEED;
        double margin = bleed ? BLEED : 0;
        double scale = dpi / 254.0;
        int w = (int) Math.round((WIDTH + 2 * margin) * scale);
        int h = (int) Math.round((HEIGHT + 2 * margin) * scale);
        var image = new BufferedImage(
                w, h, edge == Edge.ROUNDED ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB);
        var g = image.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_FRACTIONALMETRICS, RenderingHints.VALUE_FRACTIONALMETRICS_ON);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.scale(scale, scale);
            g.translate(margin, margin);
            if (edge == Edge.ROUNDED) {
                g.setClip(new RoundRectangle2D.Double(0, 0, WIDTH, HEIGHT, 64, 64));
            } else {
                // Avec fond perdu, le fond déborde de 2 mm de chaque côté.
                g.setClip(new Rectangle2D.Double(-margin, -margin, WIDTH + 2 * margin, HEIGHT + 2 * margin));
            }
            painter.paint(g);
        } finally {
            g.dispose();
        }
        return image;
    }

    private Style latin(int weight, float size, Color color, double lineHeight) {
        return new Style(fonts.latin(weight), fonts.arabic(weight), size, color, lineHeight, 0f);
    }

    private Style tracked(int weight, float size, Color color, double lineHeight, float tracking) {
        return new Style(fonts.latin(weight), fonts.arabic(weight), size, color, lineHeight, tracking);
    }

    // ------------------------------------------------------------------ recto

    private void drawRecto(Graphics2D g, CardPrint card, ClubIdentity club) {
        fillAll(g, NAVY);
        // Disque décoratif (right -140, top -200, 520).
        g.setColor(new Color(255, 255, 255, 13));
        g.fill(new Ellipse2D.Double(WIDTH + 140 - 520, -200, 520, 520));

        logo(g, club.logo(), 40, 36, 84);
        var title = new Style(fonts.heading, fonts.heading, 30f, Color.WHITE, 1.1, 0f);
        PrintText.line(g, club.nameFr(), title, 142, 39, 420, START);
        PrintText.line(g, club.nameAr(), latin(400, 26f, GOLD, 1.2), 142, 77, 420, START);
        PrintText.line(g, "CARTE DE MEMBRE", tracked(600, 19f, GOLD, 1.25, 0.12f), 456, 42, 360, END);
        PrintText.line(g, "بطاقة عضو", latin(400, 24f, Color.WHITE, 1.25), 456, 42 + 19 * 1.25, 360, END, true);

        photo(g, card);

        var nameStyle = PrintText.fitName(
                g,
                card.printedName(),
                new Style(fonts.heading, fonts.heading, 40f, Color.WHITE, 1.08, 0f),
                315,
                2,
                22f);
        PrintText.paragraph(g, card.printedName(), nameStyle, 260, 146, 315, START, false);

        double top = 254;
        top = field(g, "Catégorie · الفئة", card.categoryLabel(), top);
        top = field(g, "N° de membre · رقم العضوية", card.memberNumber(), top);
        field(g, "Valable jusqu’au · صالحة حتى", DATE.format(card.validUntil()), top);

        // QR code de 20 mm sur fond blanc (596, 130, 220 × 220, rayon 16).
        g.setColor(Color.WHITE);
        g.fill(new RoundRectangle2D.Double(596, 130, 220, 220, 32, 32));
        g.setColor(NAVY);
        // Le carré blanc sert de zone de silence (4 modules).
        QrCode.draw(g, card.verificationUrl(), 596, 130, 220);

        PrintText.line(
                g,
                mr.cjd.site.cards.domain.VerificationCode.display(card.verificationCode()),
                tracked(600, 19.5f, Color.WHITE, 1.25, 0.06f),
                596,
                364,
                220,
                CENTER);
        PrintText.line(g, "Scannez pour vérifier", latin(400, 16f, MUTED, 1.3), 596, 396, 220, CENTER);
        PrintText.line(g, "امسح للتحقق", latin(400, 16f, MUTED, 1.3), 596, 396 + 16 * 1.3, 220, CENTER, true);

        goldBand(g);
    }

    private double field(Graphics2D g, String label, String value, double top) {
        PrintText.line(g, label, latin(400, 17.5f, MUTED, 1.2), 260, top, 315, START);
        double valueTop = top + 17.5 * 1.2;
        PrintText.line(
                g,
                value == null || value.isBlank() ? "—" : value,
                latin(600, 27f, Color.WHITE, 1.25),
                260,
                valueTop,
                315,
                START);
        return valueTop + 27 * 1.25 + 12;
    }

    private void photo(Graphics2D g, CardPrint card) {
        // Cadre blanc de 6 unités (40, 150, 190 × 235, rayon 16).
        Shape frame = new RoundRectangle2D.Double(40, 150, 190, 235, 32, 32);
        g.setColor(Color.WHITE);
        g.fill(frame);
        Shape inner = new RoundRectangle2D.Double(46, 156, 178, 223, 20, 20);
        var picture = read(card.photo());
        var clip = g.getClip();
        g.clip(inner);
        if (picture != null) {
            // object-fit: cover.
            double scale = Math.max(178.0 / picture.getWidth(), 223.0 / picture.getHeight());
            double w = picture.getWidth() * scale;
            double h = picture.getHeight() * scale;
            g.drawImage(
                    picture,
                    (int) Math.round(46 + (178 - w) / 2),
                    (int) Math.round(156 + (223 - h) / 2),
                    (int) Math.round(w),
                    (int) Math.round(h),
                    null);
        } else {
            // Cas limite « photo absente » : initiales sur fond bleu.
            g.setColor(BLUE);
            g.fill(inner);
            var initials = new Style(fonts.heading, fonts.heading, 72f, Color.WHITE, 1.0, 0f);
            PrintText.line(g, card.initials(), initials, 46, 156 + (223 - 72) / 2.0, 178, CENTER);
        }
        g.setClip(clip);
    }

    // ------------------------------------------------------------------ verso

    private void drawVerso(Graphics2D g, CardPrint card, ClubIdentity club) {
        fillAll(g, PAPER);
        // Bandeau de 74 unités.
        g.setColor(NAVY);
        g.fill(new Rectangle2D.Double(-BLEED, -BLEED, WIDTH + 2 * BLEED, 74 + BLEED));
        logo(g, club.logo(), 40, 13, 48);
        PrintText.line(
                g, "C.J.D · Soutien scolaire", latin(600, 22f, Color.WHITE, 1.2), 104, 37 - 22 * 0.6, 400, START);
        PrintText.line(g, club.nameAr(), latin(400, 23f, GOLD, 1.2), 456, 37 - 23 * 0.6, 360, END, true);

        PrintText.paragraph(
                g,
                "Cette carte atteste que son titulaire est membre du " + club.nameFr() + " pour l’exercice "
                        + card.fiscalYearLabel() + ". Elle est strictement personnelle.",
                latin(400, 21.5f, INK, 1.42),
                40,
                94,
                776,
                START,
                false);
        PrintText.paragraph(
                g,
                "تشهد هذه البطاقة بأن حاملها عضو في " + club.nameAr() + " للسنة \u202A" + card.fiscalYearLabel()
                        + "\u202C" + ". وهي بطاقة شخصية.",
                latin(400, 22.5f, INK, 1.5),
                40,
                166,
                776,
                END,
                true);

        // Encadré de vérification (40, 252, 776 × 154, bordure 3,5, rayon 18).
        var box = new RoundRectangle2D.Double(40 + 1.75, 252 + 1.75, 776 - 3.5, 154 - 3.5, 36, 36);
        g.setColor(Color.WHITE);
        g.fill(box);
        g.setColor(NAVY);
        g.setStroke(new BasicStroke(3.5f));
        g.draw(box);
        PrintText.line(g, "Vérifier cette carte · التحقق من البطاقة", latin(700, 21f, NAVY, 1.2), 66, 272, 724, START);
        PrintText.line(
                g,
                "Scannez le QR code au recto, ou ouvrez " + club.siteDomain() + "/verifier et saisissez :",
                latin(400, 18.5f, TEXT, 1.35),
                66,
                306,
                724,
                START);
        PrintText.line(
                g,
                mr.cjd.site.cards.domain.VerificationCode.display(card.verificationCode()),
                tracked(700, 33f, NAVY, 1.2, 0.08f),
                66,
                342,
                724,
                START);

        var small = latin(400, 17f, SOFT, 1.35);
        PrintText.line(g, "Récépissé " + club.receipt(), small, 40, 426, 500, START);
        PrintText.line(g, "Carte trouvée ? " + club.phone(), small, 40, 426 + 17 * 1.35, 500, START);
        PrintText.line(g, "إذا وجدت هذه البطاقة", small, 516, 426, 300, END, true);
        PrintText.line(g, "يرجى الاتصال بالنادي", small, 516, 426 + 17 * 1.35, 300, END, true);

        goldBand(g);
    }

    // ------------------------------------------------------------------ communs

    private static void fillAll(Graphics2D g, Color color) {
        g.setColor(color);
        g.fill(new Rectangle2D.Double(-BLEED, -BLEED, WIDTH + 2 * BLEED, HEIGHT + 2 * BLEED));
    }

    private static void goldBand(Graphics2D g) {
        g.setColor(GOLD);
        g.fill(new Rectangle2D.Double(-BLEED, HEIGHT - 18, WIDTH + 2 * BLEED, 18 + BLEED));
    }

    private void logo(Graphics2D g, byte[] png, double x, double y, double size) {
        var disc = new Ellipse2D.Double(x, y, size, size);
        g.setColor(Color.WHITE);
        g.fill(disc);
        var image = read(png);
        if (image == null) {
            return;
        }
        var clip = g.getClip();
        g.clip(disc);
        double scale = Math.min(size / image.getWidth(), size / image.getHeight());
        double w = image.getWidth() * scale;
        double h = image.getHeight() * scale;
        g.drawImage(
                image,
                (int) Math.round(x + (size - w) / 2),
                (int) Math.round(y + (size - h) / 2),
                (int) Math.round(w),
                (int) Math.round(h),
                null);
        g.setClip(clip);
    }

    private static BufferedImage read(byte[] bytes) {
        if (bytes == null || bytes.length == 0) {
            return null;
        }
        try {
            return ImageIO.read(new ByteArrayInputStream(bytes));
        } catch (IOException e) {
            return null;
        }
    }
}
