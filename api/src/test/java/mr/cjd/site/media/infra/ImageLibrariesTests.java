package mr.cjd.site.media.infra;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.Color;
import java.awt.color.ColorSpace;
import java.awt.image.BufferedImage;
import java.awt.image.ColorConvertOp;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import net.coobird.thumbnailator.Thumbnails;
import org.junit.jupiter.api.Test;

/** Garde-fou de la SPEC 003 (spike T005, R-01, R-05) : WebP, orientation EXIF et conversion de profil fonctionnent sur cette JVM. */
class ImageLibrariesTests {

    private static BufferedImage gradient(int width, int height) {
        var image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        for (int x = 0; x < width; x++) {
            for (int y = 0; y < height; y++) {
                image.setRGB(x, y, new Color(x * 255 / width, y * 255 / height, 128).getRGB());
            }
        }
        return image;
    }

    /** JPEG avec un segment APP1 EXIF minimal qui porte seulement l'orientation. */
    private static byte[] jpegWithOrientation(BufferedImage image, int orientation) throws Exception {
        var output = new ByteArrayOutputStream();
        ImageIO.write(image, "jpg", output);
        var jpeg = output.toByteArray();
        byte[] tiff = {
            'M',
            'M',
            0,
            42,
            0,
            0,
            0,
            8, // en-tête TIFF gros-boutiste, premier IFD à l'octet 8
            0,
            1, // une entrée
            0x01,
            0x12,
            0,
            3,
            0,
            0,
            0,
            1,
            0,
            (byte) orientation,
            0,
            0, // orientation (0x0112), SHORT, 1 valeur
            0,
            0,
            0,
            0 // pas d'autre IFD
        };
        var exif = new ByteArrayOutputStream();
        exif.write("Exif\0\0".getBytes());
        exif.write(tiff);
        int length = exif.size() + 2;
        var result = new ByteArrayOutputStream();
        result.write(jpeg, 0, 2); // SOI
        result.write(0xFF);
        result.write(0xE1);
        result.write(length >> 8);
        result.write(length & 0xFF);
        result.write(exif.toByteArray());
        result.write(jpeg, 2, jpeg.length - 2);
        return result.toByteArray();
    }

    @Test
    void webpIsReadAndWrittenWithImageIO() throws Exception {
        var writers = ImageIO.getImageWritersByMIMEType("image/webp");
        assertThat(writers.hasNext()).as("écrivain WebP enregistré").isTrue();
        var output = new ByteArrayOutputStream();
        assertThat(ImageIO.write(gradient(480, 320), "webp", output)).isTrue();
        var bytes = output.toByteArray();
        assertThat(bytes).startsWith((byte) 'R', (byte) 'I', (byte) 'F', (byte) 'F');
        var reread = ImageIO.read(new ByteArrayInputStream(bytes));
        assertThat(reread.getWidth()).isEqualTo(480);
        assertThat(reread.getHeight()).isEqualTo(320);
    }

    @Test
    void thumbnailatorStraightensTheEightExifOrientations() throws Exception {
        for (int orientation = 1; orientation <= 8; orientation++) {
            var source = jpegWithOrientation(gradient(200, 100), orientation);
            var output = new ByteArrayOutputStream();
            Thumbnails.of(new ByteArrayInputStream(source))
                    .scale(1.0)
                    .outputFormat("jpg")
                    .toOutputStream(output);
            var reread = ImageIO.read(new ByteArrayInputStream(output.toByteArray()));
            boolean exchange = orientation >= 5;
            assertThat(reread.getWidth())
                    .as("largeur, orientation " + orientation)
                    .isEqualTo(exchange ? 100 : 200);
            assertThat(reread.getHeight())
                    .as("hauteur, orientation " + orientation)
                    .isEqualTo(exchange ? 200 : 100);
        }
    }

    @Test
    void profileConversionToSrgbChangesPixels() {
        // Pas de profil Display P3 dans le JDK : on vérifie que la chaîne ColorConvertOp fonctionne avec un profil
        // différent de sRGB (R-05) ; la photo d'iPhone réelle reste à contrôler à la main (voir research.md).
        var linear = new BufferedImage(
                1, 1, BufferedImage.TYPE_INT_RGB); // pixel interprété comme linéaire puis converti en sRGB
        linear.setRGB(0, 0, new Color(64, 64, 64).getRGB());
        var source = ColorSpace.getInstance(ColorSpace.CS_LINEAR_RGB);
        var target = ColorSpace.getInstance(ColorSpace.CS_sRGB);
        var op = new ColorConvertOp(source, target, null);
        var raster = op.filter(linear.getRaster(), null);
        int converti = raster.getSample(0, 0, 0);
        assertThat(converti).isNotEqualTo(64);
    }
}
