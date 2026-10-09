package mr.cjd.site.settings.infra;

import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import javax.imageio.ImageIO;
import mr.cjd.site.common.ApiError;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Prépare le logo téléversé (R-05) : type réel vérifié par les octets magiques (PNG ou JPEG seulement), image relue
 * puis <strong>réencodée en PNG</strong> (métadonnées et contenu parasite supprimés), plus grand côté réduit à 1024 px.
 */
@Component
public class LogoProcessing {

    static final int MAX_SIDE = 1024;
    /** Garde-fou contre les images « bombes » (peu d'octets, énormément de pixels) : refus avant de décoder. */
    private static final long PIXELS_MAX = 16_000_000L;

    /** Au plus deux décodages à la fois : un envoi massif ne peut pas saturer la mémoire (revue sécurité). */
    private final java.util.concurrent.Semaphore decodings = new java.util.concurrent.Semaphore(2);

    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
    private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};

    /** @return le PNG à enregistrer ; @throws ApiError 422 si le fichier n'est pas un PNG ou un JPEG lisible */
    public byte[] process(byte[] bytes) {
        if (!startsWith(bytes, PNG) && !startsWith(bytes, JPEG)) {
            throw refusal("Le logo doit être une image PNG ou JPEG.");
        }
        if (!decodings.tryAcquire()) {
            throw ApiError.tooManyRequests(5);
        }
        try {
            return decoder(bytes);
        } finally {
            decodings.release();
        }
    }

    private byte[] decoder(byte[] bytes) {
        try (var entry = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            var readers = ImageIO.getImageReaders(entry);
            if (!readers.hasNext()) {
                throw refusal("Ce fichier n'est pas une image lisible.");
            }
            var reader = readers.next();
            try {
                reader.setInput(entry, true, true);
                if ((long) reader.getWidth(0) * reader.getHeight(0) > PIXELS_MAX) {
                    throw refusal("L'image est trop grande (16 millions de pixels au maximum).");
                }
                var image = reader.read(0);
                return toPng(reduce(image));
            } finally {
                reader.dispose();
            }
        } catch (IOException | RuntimeException e) {
            if (e instanceof ApiError error) {
                throw error;
            }
            throw refusal("Ce fichier n'est pas une image lisible.");
        }
    }

    private static BufferedImage reduce(BufferedImage image) {
        var largest = Math.max(image.getWidth(), image.getHeight());
        // Toujours redessiner en ARGB : supprime les profils et les modes d'image que PNG ne sait pas écrire.
        double scale = largest > MAX_SIDE ? (double) MAX_SIDE / largest : 1.0;
        int width = Math.max(1, (int) Math.round(image.getWidth() * scale));
        int height = Math.max(1, (int) Math.round(image.getHeight() * scale));
        var result = new BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = result.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.drawImage(image, 0, 0, width, height, null);
        } finally {
            g.dispose();
        }
        return result;
    }

    private static byte[] toPng(BufferedImage image) throws IOException {
        var output = new ByteArrayOutputStream();
        if (!ImageIO.write(image, "png", output)) {
            throw refusal("Ce fichier n'est pas une image lisible.");
        }
        return output.toByteArray();
    }

    private static boolean startsWith(byte[] bytes, byte[] signature) {
        if (bytes == null || bytes.length < signature.length) {
            return false;
        }
        for (int i = 0; i < signature.length; i++) {
            if (bytes[i] != signature[i]) {
                return false;
            }
        }
        return true;
    }

    private static ApiError refusal(String detail) {
        return new ApiError(HttpStatus.UNPROCESSABLE_CONTENT, "Logo invalide", detail);
    }
}
