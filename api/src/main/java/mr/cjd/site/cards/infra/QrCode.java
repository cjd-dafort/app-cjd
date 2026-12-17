package mr.cjd.site.cards.infra;

import com.google.zxing.EncodeHintType;
import com.google.zxing.WriterException;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;
import com.google.zxing.qrcode.encoder.ByteMatrix;
import com.google.zxing.qrcode.encoder.Encoder;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.Path2D;
import java.awt.geom.Rectangle2D;
import java.util.Map;

/**
 * QR code de la carte (research.md R-02) : correction d'erreur M, zone de silence de 4 modules, dessiné en vectoriel
 * (net à toute résolution).
 */
public final class QrCode {

    static final int QUIET_ZONE = 4;

    private QrCode() {}

    static ByteMatrix encode(String content) {
        try {
            return Encoder.encode(content, ErrorCorrectionLevel.M, Map.of(EncodeHintType.CHARACTER_SET, "UTF-8"))
                    .getMatrix();
        } catch (WriterException e) {
            throw new IllegalStateException("QR code impossible pour ce contenu", e);
        }
    }

    /** Tracé SVG du QR (un module = une unité), zone de silence comprise dans {@code size}. */
    public record Svg(int size, String path) {}

    public static Svg svg(String content) {
        var matrix = encode(content);
        var path = new StringBuilder();
        for (int row = 0; row < matrix.getHeight(); row++) {
            int col = 0;
            while (col < matrix.getWidth()) {
                if (matrix.get(col, row) != 1) {
                    col++;
                    continue;
                }
                int end = col;
                while (end < matrix.getWidth() && matrix.get(end, row) == 1) {
                    end++;
                }
                path.append('M')
                        .append(col + QUIET_ZONE)
                        .append(' ')
                        .append(row + QUIET_ZONE)
                        .append('h')
                        .append(end - col)
                        .append("v1h-")
                        .append(end - col)
                        .append('z');
                col = end;
            }
        }
        return new Svg(matrix.getWidth() + 2 * QUIET_ZONE, path.toString());
    }

    /** Dessine le QR, zone de silence comprise, dans le carré {@code (x, y, size)} ; le fond reste à l'appelant. */
    static void draw(Graphics2D g, String content, double x, double y, double size) {
        var matrix = encode(content);
        int modules = matrix.getWidth() + 2 * QUIET_ZONE;
        double module = size / modules;
        // Un seul tracé, par plages horizontales, sans lissage : aucun filet clair entre deux modules.
        var path = new Path2D.Double(Path2D.WIND_NON_ZERO);
        for (int row = 0; row < matrix.getHeight(); row++) {
            int col = 0;
            while (col < matrix.getWidth()) {
                if (matrix.get(col, row) != 1) {
                    col++;
                    continue;
                }
                int end = col;
                while (end < matrix.getWidth() && matrix.get(end, row) == 1) {
                    end++;
                }
                path.append(
                        new Rectangle2D.Double(
                                x + (col + QUIET_ZONE) * module,
                                y + (row + QUIET_ZONE) * module,
                                (end - col) * module,
                                module),
                        false);
                col = end;
            }
        }
        var antialiasing = g.getRenderingHint(RenderingHints.KEY_ANTIALIASING);
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_OFF);
        g.fill(path);
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, antialiasing);
    }
}
