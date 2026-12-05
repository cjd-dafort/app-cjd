package mr.cjd.site.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.attribute.FileTime;
import java.time.Duration;
import java.time.Instant;
import javax.imageio.ImageIO;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.media.api.PrivateDocuments;
import mr.cjd.site.media.domain.MediaCleanup;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** SPEC 013, T011 : documents privés (justificatifs de caisse) — formats, métadonnées retirées, jamais balayés. */
class PrivateDocumentsTests extends MediaIntegrationTest {

    @Autowired
    private PrivateDocuments documents;

    @Autowired
    private MediaCleanup cleanup;

    @Test
    void photoWithGpsIsStoredAsUprightJpegWithoutMetadata() throws Exception {
        // 60 × 40 avec orientation 6 (rotation de 90°) et une position GPS.
        var source = ImageFactory.jpegWithExif(ImageFactory.realisticPhoto(60, 40), 6, true);

        var stored = documents.store("receipts", source);

        assertThat(stored.key()).matches("private/receipts/\\d{4}/\\d{2}/[0-9a-f-]+\\.jpg");
        assertThat(stored.contentType()).isEqualTo("image/jpeg");
        byte[] bytes;
        try (var in = documents.read(stored.key())) {
            bytes = in.readAllBytes();
        }
        assertThat(new String(bytes, StandardCharsets.ISO_8859_1)).doesNotContain("Exif");
        var image = ImageIO.read(new ByteArrayInputStream(bytes));
        assertThat(image.getWidth()).as("redressée selon l'orientation").isEqualTo(40);
        assertThat(image.getHeight()).isEqualTo(60);
    }

    @Test
    void pdfIsKeptAsIs() throws Exception {
        var pdf = "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF".getBytes(StandardCharsets.ISO_8859_1);
        var stored = documents.store("receipts", pdf);
        assertThat(stored.contentType()).isEqualTo("application/pdf");
        assertThat(stored.key()).endsWith(".pdf");
        try (var in = documents.read(stored.key())) {
            assertThat(in.readAllBytes()).isEqualTo(pdf);
        }
        documents.delete(stored.key());
        assertThat(MEDIA.resolve(stored.key())).doesNotExist();
    }

    @Test
    void svgTextAndOversizedFilesAreRefused() {
        var svg = "<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>".getBytes(StandardCharsets.UTF_8);
        assertThatThrownBy(() -> documents.store("receipts", svg))
                .isInstanceOfSatisfying(
                        ApiError.class, e -> assertThat(e.status()).isEqualTo(HttpStatus.UNSUPPORTED_MEDIA_TYPE));
        assertThatThrownBy(() -> documents.store("receipts", "bonjour".getBytes(StandardCharsets.UTF_8)))
                .isInstanceOf(ApiError.class);
        var huge = new byte[16 * 1024 * 1024];
        huge[0] = '%';
        huge[1] = 'P';
        huge[2] = 'D';
        huge[3] = 'F';
        huge[4] = '-';
        assertThatThrownBy(() -> documents.store("receipts", huge))
                .isInstanceOfSatisfying(
                        ApiError.class, e -> assertThat(e.status()).isEqualTo(HttpStatus.CONTENT_TOO_LARGE));
    }

    @Test
    void mediaCleanupNeverSweepsReceipts() throws Exception {
        var stored = documents.store("receipts", ImageFactory.jpeg(ImageFactory.realisticPhoto(30, 30)));
        var file = MEDIA.resolve(stored.key());
        var now = Instant.now();
        Files.setLastModifiedTime(file, FileTime.from(now.minus(Duration.ofDays(400))));

        cleanup.execute(now);

        assertThat(file).as("un justificatif n'est pas un média orphelin").exists();
    }

    @Test
    void folderAndKeyCannotEscapeThePrivateArea() {
        assertThatThrownBy(() -> documents.store("../public", new byte[] {1}))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> documents.read("private/../../etc/passwd"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
