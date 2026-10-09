package mr.cjd.site.medias.infra;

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
class BibliothequesImagesTests {

    private static BufferedImage degrade(int largeur, int hauteur) {
        var image = new BufferedImage(largeur, hauteur, BufferedImage.TYPE_INT_RGB);
        for (int x = 0; x < largeur; x++) {
            for (int y = 0; y < hauteur; y++) {
                image.setRGB(x, y, new Color(x * 255 / largeur, y * 255 / hauteur, 128).getRGB());
            }
        }
        return image;
    }

    /** JPEG avec un segment APP1 EXIF minimal qui porte seulement l'orientation. */
    private static byte[] jpegAvecOrientation(BufferedImage image, int orientation) throws Exception {
        var sortie = new ByteArrayOutputStream();
        ImageIO.write(image, "jpg", sortie);
        var jpeg = sortie.toByteArray();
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
        int longueur = exif.size() + 2;
        var resultat = new ByteArrayOutputStream();
        resultat.write(jpeg, 0, 2); // SOI
        resultat.write(0xFF);
        resultat.write(0xE1);
        resultat.write(longueur >> 8);
        resultat.write(longueur & 0xFF);
        resultat.write(exif.toByteArray());
        resultat.write(jpeg, 2, jpeg.length - 2);
        return resultat.toByteArray();
    }

    @Test
    void leWebpSeLitEtSEcritAvecImageIO() throws Exception {
        var ecrivains = ImageIO.getImageWritersByMIMEType("image/webp");
        assertThat(ecrivains.hasNext()).as("écrivain WebP enregistré").isTrue();
        var sortie = new ByteArrayOutputStream();
        assertThat(ImageIO.write(degrade(480, 320), "webp", sortie)).isTrue();
        var octets = sortie.toByteArray();
        assertThat(octets).startsWith((byte) 'R', (byte) 'I', (byte) 'F', (byte) 'F');
        var relu = ImageIO.read(new ByteArrayInputStream(octets));
        assertThat(relu.getWidth()).isEqualTo(480);
        assertThat(relu.getHeight()).isEqualTo(320);
    }

    @Test
    void thumbnailatorRedresseLesHuitOrientationsExif() throws Exception {
        for (int orientation = 1; orientation <= 8; orientation++) {
            var source = jpegAvecOrientation(degrade(200, 100), orientation);
            var sortie = new ByteArrayOutputStream();
            Thumbnails.of(new ByteArrayInputStream(source))
                    .scale(1.0)
                    .outputFormat("jpg")
                    .toOutputStream(sortie);
            var relu = ImageIO.read(new ByteArrayInputStream(sortie.toByteArray()));
            boolean echange = orientation >= 5;
            assertThat(relu.getWidth())
                    .as("largeur, orientation " + orientation)
                    .isEqualTo(echange ? 100 : 200);
            assertThat(relu.getHeight())
                    .as("hauteur, orientation " + orientation)
                    .isEqualTo(echange ? 200 : 100);
        }
    }

    @Test
    void uneConversionDeProfilVersSrgbModifieLesPixels() {
        // Pas de profil Display P3 dans le JDK : on vérifie que la chaîne ColorConvertOp fonctionne avec un profil
        // différent de sRGB (R-05) ; la photo d'iPhone réelle reste à contrôler à la main (voir research.md).
        var lineaire = new BufferedImage(
                1, 1, BufferedImage.TYPE_INT_RGB); // pixel interprété comme linéaire puis converti en sRGB
        lineaire.setRGB(0, 0, new Color(64, 64, 64).getRGB());
        var source = ColorSpace.getInstance(ColorSpace.CS_LINEAR_RGB);
        var cible = ColorSpace.getInstance(ColorSpace.CS_sRGB);
        var op = new ColorConvertOp(source, cible, null);
        var raster = op.filter(lineaire.getRaster(), null);
        int converti = raster.getSample(0, 0, 0);
        assertThat(converti).isNotEqualTo(64);
    }
}
