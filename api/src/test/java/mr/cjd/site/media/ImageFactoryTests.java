package mr.cjd.site.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayInputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;

/** L'aide de test produit bien ce qu'elle annonce : sans elle, les tests de métadonnées ne prouveraient rien. */
class ImageFactoryTests {

    private static final java.awt.image.BufferedImage IMAGE = ImageFactory.withPlaceholder(200, 100);

    @Test
    void jpegWithExifCarriesExifBlockAndStaysReadable() throws Exception {
        var bytes = ImageFactory.jpegWithExif(IMAGE, 6, true);
        assertThat(ImageFactory.metadata(bytes)).contains("APP1-EXIF");
        assertThat(ImageFactory.containsGps(bytes)).isTrue();
        assertThat(ImageIO.read(new ByteArrayInputStream(bytes)).getWidth()).isEqualTo(200);
    }

    @Test
    void pngWithExifCarriesExifBlockAndStaysReadable() throws Exception {
        var bytes = ImageFactory.pngWithExif(IMAGE, true);
        assertThat(ImageFactory.metadata(bytes)).contains("eXIf");
        assertThat(ImageFactory.containsGps(bytes)).isTrue();
        assertThat(ImageIO.read(new ByteArrayInputStream(bytes)).getHeight()).isEqualTo(100);
    }

    @Test
    void webpWithExifCarriesExifBlockAndStaysReadable() throws Exception {
        var bytes = ImageFactory.webpWithExif(IMAGE, true);
        assertThat(ImageFactory.metadata(bytes)).contains("EXIF");
        assertThat(ImageFactory.containsGps(bytes)).isTrue();
        var reread = ImageIO.read(new ByteArrayInputStream(bytes));
        assertThat(reread).as("le WebP étendu doit rester décodable").isNotNull();
        assertThat(reread.getWidth()).isEqualTo(200);
    }

    @Test
    void filesWithoutMetadataAreNotFlagged() {
        assertThat(ImageFactory.metadata(ImageFactory.jpeg(IMAGE))).isEmpty();
        assertThat(ImageFactory.metadata(ImageFactory.png(IMAGE))).isEmpty();
        assertThat(ImageFactory.metadata(ImageFactory.webp(IMAGE))).isEmpty();
        assertThat(ImageFactory.containsGps(ImageFactory.jpeg(IMAGE))).isFalse();
    }

    @Test
    void fakeFilesAndTrapsAreProduced() throws Exception {
        assertThat(ImageIO.read(new ByteArrayInputStream(ImageFactory.fakeJpeg())))
                .isNull();
        assertThat(new String(ImageFactory.heicHeader(), 4, 8, java.nio.charset.StandardCharsets.ISO_8859_1))
                .isEqualTo("ftypheic");
        assertThat(ImageFactory.svgTraps()).hasSizeGreaterThanOrEqualTo(10);
        assertThat(ImageFactory.svgAttaquesXml()).containsKeys("xxe", "milliardRires", "pasUnSvg");
        var bomb = ImageIO.getImageReadersByFormatName("png").next();
        try (var stream =
                ImageIO.createImageInputStream(new ByteArrayInputStream(ImageFactory.pngDeclaring(10000, 5000)))) {
            bomb.setInput(stream);
            assertThat((long) bomb.getWidth(0) * bomb.getHeight(0)).isEqualTo(50_000_000L);
        }
    }

    @Test
    void realisticTwelveMegapixelPhotoCompressesLikeAPhoto() {
        var image = ImageFactory.realisticPhoto(960, 640);
        var jpeg = ImageFactory.jpeg(image);
        // Un bruit blanc donnerait plusieurs centaines de Ko à cette taille ; une photo reste modeste.
        assertThat(jpeg.length).isLessThan(250_000);
    }
}
