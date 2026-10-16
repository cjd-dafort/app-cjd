package mr.cjd.site.media.infra;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayInputStream;
import java.util.ArrayList;
import javax.imageio.ImageIO;
import mr.cjd.site.media.ImageFactory;
import mr.cjd.site.media.domain.FileType;
import mr.cjd.site.media.domain.Slot;
import org.junit.jupiter.api.Test;
import org.springframework.util.unit.DataSize;

/** Revue sécurité B1 : aucun WebP reçu n'est décodé par la libwebp native de 2020 (CVE-2023-4863). */
class SafeReadersTests {

    private static java.util.List<String> webpReaders() {
        var names = new ArrayList<String>();
        ImageIO.getImageReadersByFormatName("webp")
                .forEachRemaining(
                        r -> names.add(r.getOriginatingProvider().getClass().getName()));
        ImageIO.getImageReadersByMIMEType("image/webp")
                .forEachRemaining(
                        r -> names.add(r.getOriginatingProvider().getClass().getName()));
        return names;
    }

    @Test
    void nativeReaderIsRemovedAndPureJavaReaderRemainsForWebp() {
        // Charger les classes qui lisent des images retire le lecteur natif.
        new FileCheck(DataSize.ofMegabytes(15), 40_000_000L);
        new ImageProcessing(75, 78, 95);

        var readers = webpReaders();

        assertThat(readers).isNotEmpty();
        assertThat(readers).noneMatch(name -> name.startsWith("com.luciad."));
        assertThat(readers).allMatch(name -> name.startsWith("com.twelvemonkeys."));
    }

    @Test
    void nativeWebpWriterRemainsAvailableToProduceVersions() {
        new ImageProcessing(75, 78, 95);

        assertThat(ImageIO.getImageWritersByFormatName("webp").hasNext()).isTrue();
    }

    @Test
    void receivedWebpIsDecodedByPureJavaReader() throws Exception {
        var check = new FileCheck(DataSize.ofMegabytes(15), 40_000_000L);
        var processing = new ImageProcessing(75, 78, 95);
        var image = ImageFactory.realisticPhoto(800, 600);
        var sources = java.util.List.of(
                ImageFactory.webp(image), // WebP simple
                ImageFactory.webpWithExif(image, true)); // WebP étendu (VP8X) avec métadonnées

        for (var source : sources) {
            var verified = check.check(source);
            assertThat(verified.type()).isEqualTo(FileType.WEBP);
            assertThat(verified.width()).isEqualTo(800);
            var processed = processing.process(source, FileType.WEBP, Slot.ACTION);
            assertThat(processed.width()).isEqualTo(800);
            assertThat(ImageIO.read(new ByteArrayInputStream(processed.original())))
                    .isNotNull();
        }
    }
}
