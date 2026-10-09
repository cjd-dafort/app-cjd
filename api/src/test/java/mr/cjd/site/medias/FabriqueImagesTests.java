package mr.cjd.site.medias;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayInputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;

/** L'aide de test produit bien ce qu'elle annonce : sans elle, les tests de métadonnées ne prouveraient rien. */
class FabriqueImagesTests {

    private static final java.awt.image.BufferedImage IMAGE = FabriqueImages.avecRepere(200, 100);

    @Test
    void unJpegAvecExifPorteUnBlocExifEtResteLisible() throws Exception {
        var octets = FabriqueImages.jpegAvecExif(IMAGE, 6, true);
        assertThat(FabriqueImages.metadonnees(octets)).contains("APP1-EXIF");
        assertThat(FabriqueImages.contientGps(octets)).isTrue();
        assertThat(ImageIO.read(new ByteArrayInputStream(octets)).getWidth()).isEqualTo(200);
    }

    @Test
    void unPngAvecExifPorteUnBlocExifEtResteLisible() throws Exception {
        var octets = FabriqueImages.pngAvecExif(IMAGE, true);
        assertThat(FabriqueImages.metadonnees(octets)).contains("eXIf");
        assertThat(FabriqueImages.contientGps(octets)).isTrue();
        assertThat(ImageIO.read(new ByteArrayInputStream(octets)).getHeight()).isEqualTo(100);
    }

    @Test
    void unWebpAvecExifPorteUnBlocExifEtResteLisible() throws Exception {
        var octets = FabriqueImages.webpAvecExif(IMAGE, true);
        assertThat(FabriqueImages.metadonnees(octets)).contains("EXIF");
        assertThat(FabriqueImages.contientGps(octets)).isTrue();
        var relu = ImageIO.read(new ByteArrayInputStream(octets));
        assertThat(relu).as("le WebP étendu doit rester décodable").isNotNull();
        assertThat(relu.getWidth()).isEqualTo(200);
    }

    @Test
    void lesFichiersSansMetadonneesNeSontPasSignales() {
        assertThat(FabriqueImages.metadonnees(FabriqueImages.jpeg(IMAGE))).isEmpty();
        assertThat(FabriqueImages.metadonnees(FabriqueImages.png(IMAGE))).isEmpty();
        assertThat(FabriqueImages.metadonnees(FabriqueImages.webp(IMAGE))).isEmpty();
        assertThat(FabriqueImages.contientGps(FabriqueImages.jpeg(IMAGE))).isFalse();
    }

    @Test
    void lesFauxFichiersEtLesPiegesSontProduits() throws Exception {
        assertThat(ImageIO.read(new ByteArrayInputStream(FabriqueImages.fauxJpeg())))
                .isNull();
        assertThat(new String(FabriqueImages.enTeteHeic(), 4, 8, java.nio.charset.StandardCharsets.ISO_8859_1))
                .isEqualTo("ftypheic");
        assertThat(FabriqueImages.svgPieges()).hasSizeGreaterThanOrEqualTo(10);
        assertThat(FabriqueImages.svgAttaquesXml()).containsKeys("xxe", "milliardRires", "pasUnSvg");
        var bombe = ImageIO.getImageReadersByFormatName("png").next();
        try (var flux =
                ImageIO.createImageInputStream(new ByteArrayInputStream(FabriqueImages.pngDeclarant(10000, 5000)))) {
            bombe.setInput(flux);
            assertThat((long) bombe.getWidth(0) * bombe.getHeight(0)).isEqualTo(50_000_000L);
        }
    }

    @Test
    void laPhotoRealisteDouzeMegapixelsSeCompresseCommeUnePhoto() {
        var image = FabriqueImages.photoRealiste(960, 640);
        var jpeg = FabriqueImages.jpeg(image);
        // Un bruit blanc donnerait plusieurs centaines de Ko à cette taille ; une photo reste modeste.
        assertThat(jpeg.length).isLessThan(250_000);
    }
}
