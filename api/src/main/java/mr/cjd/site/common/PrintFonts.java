package mr.cjd.site.common;

import java.awt.Font;
import java.awt.FontFormatException;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import org.springframework.stereotype.Component;

/**
 * Polices de la carte (research.md R-09), embarquées dans l'API : Readex Pro (latin et arabe fusionnés) et Bricolage
 * Grotesque 800 pour le nom (README.md des polices). Un fichier absent fait échouer le démarrage plutôt que d'imprimer une carte avec une police de repli.
 */
@Component
public class PrintFonts {

    public final Font heading;
    final Font regular;
    final Font semibold;
    final Font bold;

    public PrintFonts() {
        heading = load("bricolage-grotesque-800-arabic.ttf");
        regular = load("readex-pro-400-normal.ttf");
        semibold = load("readex-pro-600-normal.ttf");
        bold = load("readex-pro-700-normal.ttf");
    }

    private static Font load(String file) {
        try (InputStream in = PrintFonts.class.getResourceAsStream("/fonts/cards/" + file)) {
            if (in == null) {
                throw new IllegalStateException("Police de la carte absente : " + file);
            }
            return Font.createFont(Font.TRUETYPE_FONT, in);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        } catch (FontFormatException e) {
            throw new IllegalStateException("Police de la carte illisible : " + file, e);
        }
    }

    /** Readex Pro, latin et arabe dans le même fichier. */
    public Font latin(int weight) {
        return weight >= 700 ? bold : weight >= 600 ? semibold : regular;
    }

    public Font arabic(int weight) {
        return latin(weight);
    }
}
