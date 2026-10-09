package mr.cjd.site.media.infra;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import mr.cjd.site.common.ApiError;
import mr.cjd.site.media.ImageFactory;
import mr.cjd.site.media.domain.FileType;
import org.junit.jupiter.api.Test;
import org.springframework.util.unit.DataSize;

/** Contrôle d'un fichier reçu : type réel par les octets, poids, pixels, avant tout décodage (R-06). */
class FileCheckTests {

    private final FileCheck check = new FileCheck(DataSize.ofMegabytes(15), 40_000_000L);
    private final java.awt.image.BufferedImage image = ImageFactory.withPlaceholder(120, 80);

    private ApiError refusal(byte[] bytes) {
        var attrape = new ApiError[1];
        assertThatThrownBy(() -> check.check(bytes)).isInstanceOfSatisfying(ApiError.class, e -> attrape[0] = e);
        return attrape[0];
    }

    @Test
    void typeIsRecognizedByMagicBytes() {
        var jpeg = check.check(ImageFactory.jpeg(image));
        assertThat(jpeg.type()).isEqualTo(FileType.JPEG);
        assertThat(jpeg.width()).isEqualTo(120);
        assertThat(jpeg.height()).isEqualTo(80);
        assertThat(check.check(ImageFactory.png(image)).type()).isEqualTo(FileType.PNG);
        assertThat(check.check(ImageFactory.webp(image)).type()).isEqualTo(FileType.WEBP);
        assertThat(check.check(ImageFactory.cleanSvg()).type()).isEqualTo(FileType.SVG);
    }

    @Test
    void fakeJpegAndTextAreRejected() {
        var e = refusal(ImageFactory.fakeJpeg());
        assertThat(e.status().value()).isEqualTo(415);
        assertThat(e.getMessage()).isEqualTo("Ce fichier n'est pas une image acceptée (JPEG, PNG, WebP).");
        assertThat(refusal(new byte[0]).status().value()).isEqualTo(415);
        assertThat(refusal("GIF89a....".getBytes()).status().value()).isEqualTo(415);
    }

    @Test
    void heicIsRejectedWithDedicatedMessage() {
        var e = refusal(ImageFactory.heicHeader());
        assertThat(e.status().value()).isEqualTo(415);
        assertThat(e.getMessage()).isEqualTo("Les photos HEIC doivent être converties en JPEG avant l'envoi.");
    }

    @Test
    void fifteenMbAndOneByteFileIsRejected() {
        var large = new byte[15 * 1024 * 1024 + 1];
        var e = refusal(large);
        assertThat(e.status().value()).isEqualTo(413);
        assertThat(e.getMessage()).isEqualTo("Le fichier dépasse 15 Mo");
    }

    @Test
    void imageDeclaringTooManyPixelsIsRejectedBeforeDecoding() {
        var e = refusal(ImageFactory.pngDeclaring(10_000, 5_000)); // 50 millions de pixels
        assertThat(e.status().value()).isEqualTo(422);
        assertThat(e.getMessage()).isEqualTo("L'image est trop grande (40 millions de pixels au maximum).");
    }

    @Test
    void truncatedImageIsUnreadable() {
        var jpeg = ImageFactory.jpeg(image);
        var cut = java.util.Arrays.copyOf(jpeg, 20);
        var e = refusal(cut);
        assertThat(e.status().value()).isEqualTo(422);
        assertThat(e.getMessage()).isEqualTo("Ce fichier n'est pas une image lisible.");
    }

    @Test
    void declaredNameOrTypeChangesNothingSinceOnlyContentCounts() {
        // Le contrôle ne reçoit que des octets : un JPEG reste un JPEG quel que soit son nom.
        assertThat(check.check(ImageFactory.jpeg(image)).type()).isEqualTo(FileType.JPEG);
    }
}
