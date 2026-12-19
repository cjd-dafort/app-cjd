package mr.cjd.site.common;

import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.awt.font.FontRenderContext;
import java.awt.font.LineBreakMeasurer;
import java.awt.font.TextAttribute;
import java.awt.font.TextLayout;
import java.text.AttributedString;
import java.util.ArrayList;
import java.util.List;

/**
 * Texte de la carte en Java2D : chaque caractère arabe prend la police arabe, les autres la police latine ; l'ordre
 * bidirectionnel et la mise en forme arabe sont faits par le JDK. Les positions suivent la planche {@code Carte-Membre}
 * (10 unités = 1 mm, {@code top} CSS et {@code line-height}).
 */
public final class PrintText {

    public enum Align {
        START,
        CENTER,
        END
    }

    /** Style d'un texte : polices latine et arabe à la même graisse, taille en unités, couleur, interlettrage (em). */
    public record Style(Font latin, Font arabic, float size, Color color, double lineHeight, float tracking) {

        public Style withSize(float newSize) {
            return new Style(latin, arabic, newSize, color, lineHeight, tracking);
        }
    }

    private PrintText() {}

    public static boolean isArabic(int codePoint) {
        return (codePoint >= 0x0600 && codePoint <= 0x06FF)
                || (codePoint >= 0x0750 && codePoint <= 0x077F)
                || (codePoint >= 0x08A0 && codePoint <= 0x08FF)
                || (codePoint >= 0xFB50 && codePoint <= 0xFDFF)
                || (codePoint >= 0xFE70 && codePoint <= 0xFEFF);
    }

    public static AttributedString attributed(String text, Style style, boolean rtl) {
        var string = new AttributedString(text);
        var latin = style.latin().deriveFont(style.size());
        var arabic = style.arabic().deriveFont(style.size());
        for (int i = 0; i < text.length(); ) {
            int cp = text.codePointAt(i);
            int next = i + Character.charCount(cp);
            // Espaces et ponctuation neutres : police du caractère précédent, pour une ligne homogène.
            boolean ar = isArabic(cp) || (!Character.isLetterOrDigit(cp) && rtl && !isLatinContext(text, i));
            string.addAttribute(TextAttribute.FONT, ar ? arabic : latin, i, next);
            i = next;
        }
        if (style.tracking() != 0f) {
            string.addAttribute(TextAttribute.TRACKING, style.tracking());
        }
        string.addAttribute(
                TextAttribute.RUN_DIRECTION, rtl ? TextAttribute.RUN_DIRECTION_RTL : TextAttribute.RUN_DIRECTION_LTR);
        return string;
    }

    private static boolean isLatinContext(String text, int index) {
        for (int i = index - 1; i >= 0; i--) {
            int cp = text.charAt(i);
            if (Character.isLetterOrDigit(cp)) {
                return !isArabic(cp);
            }
        }
        return false;
    }

    public static TextLayout layout(Graphics2D g, String text, Style style, boolean rtl) {
        return new TextLayout(attributed(text, style, rtl).getIterator(), g.getFontRenderContext());
    }

    /** Une ligne : {@code top} est le haut de la boîte CSS ; l'alignement se fait dans {@code [x, x + width]}. */
    public static void line(Graphics2D g, String text, Style style, double x, double top, double width, Align align) {
        line(g, text, style, x, top, width, align, false);
    }

    public static void line(
            Graphics2D g, String text, Style style, double x, double top, double width, Align align, boolean rtl) {
        if (text == null || text.isEmpty()) {
            return;
        }
        var layout = layout(g, text, style, rtl);
        draw(g, layout, style, x, top, width, align);
    }

    private static void draw(
            Graphics2D g, TextLayout layout, Style style, double x, double top, double width, Align align) {
        double advance = layout.getAdvance();
        double startX = switch (align) {
            case START -> x;
            case CENTER -> x + (width - advance) / 2;
            case END -> x + width - advance;
        };
        g.setColor(style.color());
        layout.draw(g, (float) startX, (float) baseline(layout, style, top));
    }

    /** Ligne de base d'une ligne CSS de hauteur {@code lineHeight × size} commençant à {@code top}. */
    public static double baseline(TextLayout layout, Style style, double top) {
        double box = style.lineHeight() * style.size();
        double glyphs = layout.getAscent() + layout.getDescent();
        return top + (box - glyphs) / 2 + layout.getAscent();
    }

    /** Coupe aux espaces (jamais au milieu d'un mot) ; un mot plus large que la boîte reste seul sur sa ligne. */
    public static List<TextLayout> wrap(Graphics2D g, String text, Style style, double width, boolean rtl) {
        var iterator = attributed(text, style, rtl).getIterator();
        FontRenderContext frc = g.getFontRenderContext();
        var measurer = new LineBreakMeasurer(iterator, frc);
        var lines = new ArrayList<TextLayout>();
        while (measurer.getPosition() < iterator.getEndIndex()) {
            var next = measurer.nextLayout((float) width, iterator.getEndIndex(), true);
            if (next == null) {
                // Mot plus large que la boîte : on le pose quand même entier.
                next = measurer.nextLayout(Float.MAX_VALUE, nextSpace(text, measurer.getPosition()), false);
            }
            lines.add(next);
        }
        return lines;
    }

    private static int nextSpace(String text, int from) {
        int space = text.indexOf(' ', from + 1);
        return space < 0 ? text.length() : space + 1;
    }

    /** Paragraphe : lignes successives de hauteur {@code lineHeight × size}. Renvoie le nombre de lignes. */
    public static int paragraph(
            Graphics2D g, String text, Style style, double x, double top, double width, Align align, boolean rtl) {
        var lines = wrap(g, text, style, width, rtl);
        double lineBox = style.lineHeight() * style.size();
        for (int i = 0; i < lines.size(); i++) {
            draw(g, lines.get(i), style, x, top + i * lineBox, width, align);
        }
        return lines.size();
    }

    /**
     * Le nom (cas limite « nom long ») : deux lignes au plus, puis taille réduite jusqu'à ce que tout tienne sans couper
     * un mot ; jamais sous {@code minSize}.
     */
    public static Style fitName(Graphics2D g, String text, Style style, double width, int maxLines, float minSize) {
        var current = style;
        while (current.size() > minSize) {
            var lines = wrap(g, text, current, width, false);
            boolean fits = lines.size() <= maxLines && lines.stream().allMatch(l -> l.getAdvance() <= width + 0.5);
            if (fits) {
                return current;
            }
            current = current.withSize(current.size() - 1f);
        }
        return current.withSize(minSize);
    }
}
