package mr.cjd.site.settings;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.regex.Pattern;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** Logo de l'association : téléversement, réencodage, refus, conservation de l'ancien (R-05). */
class LogoTests extends SettingsIntegrationTest {

    private static byte[] image(String format, int width, int height) throws Exception {
        var image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        var g = image.createGraphics();
        g.setColor(new Color(10, 42, 94));
        g.fillRect(0, 0, width, height);
        g.dispose();
        var output = new ByteArrayOutputStream();
        ImageIO.write(image, format, output);
        return output.toByteArray();
    }

    private String logoKey() {
        return dbValue("logo");
    }

    @Test
    void validLogoIsReencodedAndResized() throws Exception {
        var admin = admin();

        var response =
                admin.postFile("/api/admin/settings/logo", "file", "logo.png", "image/png", image("png", 2000, 1000));

        assertStatus(response, HttpStatus.OK);
        var key = logoKey();
        assertThat(key).matches("logo/[0-9a-f-]{36}\\.png");
        // Réponse : la clé de stockage ; l'API publique donne l'URL publique du fichier.
        assertThat(publicItem("fr").body()).contains("\"logo\":{\"value\":\"/media/" + key + "\"}");
        var file = MEDIA.resolve(key);
        assertThat(file).exists();
        var reread = ImageIO.read(new ByteArrayInputStream(Files.readAllBytes(file)));
        assertThat(reread.getWidth()).isEqualTo(1024); // plus grand côté ramené à 1024 px, proportions conservées
        assertThat(reread.getHeight()).isEqualTo(512);
        assertThat(Files.readAllBytes(file)).startsWith((byte) 0x89, (byte) 'P', (byte) 'N', (byte) 'G');
    }

    @Test
    void jpegIsAcceptedAndConvertedToPng() throws Exception {
        var admin = admin();

        var response =
                admin.postFile("/api/admin/settings/logo", "file", "logo.jpg", "image/jpeg", image("jpg", 300, 300));

        assertStatus(response, HttpStatus.OK);
        assertThat(Files.readAllBytes(MEDIA.resolve(logoKey())))
                .startsWith((byte) 0x89, (byte) 'P', (byte) 'N', (byte) 'G');
    }

    @Test
    void replacingLogoDeletesOldFile() throws Exception {
        var admin = admin();
        admin.postFile("/api/admin/settings/logo", "file", "a.png", "image/png", image("png", 100, 100));
        var old = logoKey();

        assertStatus(
                admin.postFile("/api/admin/settings/logo", "file", "b.png", "image/png", image("png", 120, 120)),
                HttpStatus.OK);

        assertThat(logoKey()).isNotEqualTo(old);
        assertThat(MEDIA.resolve(old)).doesNotExist();
        assertThat(MEDIA.resolve(logoKey())).exists();
    }

    @Test
    void nonImageOrTooHeavyLogoIsRejectedAndOldOneKept() throws Exception {
        var admin = admin();
        admin.postFile("/api/admin/settings/logo", "file", "ok.png", "image/png", image("png", 100, 100));
        var kept = logoKey();

        // Du texte renommé en .png.
        var text = admin.postFile(
                "/api/admin/settings/logo",
                "file",
                "fake.png",
                "image/png",
                "pas une image".getBytes(StandardCharsets.UTF_8));
        assertStatus(text, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(text.body()).contains("Le logo doit être une image PNG ou JPEG.");

        // Un SVG est refusé : le nettoyage de SVG n'est pas pris en charge (R-05).
        var svg = admin.postFile(
                "/api/admin/settings/logo",
                "file",
                "logo.svg",
                "image/svg+xml",
                "<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>"
                        .getBytes(StandardCharsets.UTF_8));
        assertStatus(svg, HttpStatus.UNPROCESSABLE_CONTENT);

        // Début de PNG valide mais contenu tronqué.
        var truncated = image("png", 100, 100);
        var cut = admin.postFile(
                "/api/admin/settings/logo", "file", "cut.png", "image/png", java.util.Arrays.copyOf(truncated, 40));
        assertStatus(cut, HttpStatus.UNPROCESSABLE_CONTENT);

        // Plus de 2 Mo.
        var large = new byte[3 * 1024 * 1024];
        System.arraycopy(image("png", 10, 10), 0, large, 0, 8);
        assertStatus(
                admin.postFile("/api/admin/settings/logo", "file", "large.png", "image/png", large),
                HttpStatus.CONTENT_TOO_LARGE);

        assertThat(logoKey()).isEqualTo(kept);
        assertThat(MEDIA.resolve(kept)).exists();
    }

    @Test
    void threeMbLogoIsRejected() throws Exception {
        var admin = admin();
        var large = new byte[3 * 1024 * 1024];
        System.arraycopy(image("png", 10, 10), 0, large, 0, 8);

        var response = admin.postFile("/api/admin/settings/logo", "file", "large.png", "image/png", large);

        assertStatus(response, HttpStatus.CONTENT_TOO_LARGE);
        // Le message reste « 2 Mo » pour le logo, même si la limite générale des médias est de 15 Mo.
        assertThat(response.body()).contains("Le fichier dépasse 2 Mo");
        assertThat(logoKey()).isNull();
    }

    @Test
    void imageWithVeryManyPixelsIsRejectedBeforeDecoding() throws Exception {
        var admin = admin();
        // 4100 × 4100 = 16,8 millions de pixels : très compressible (quelques Ko) mais refusée.
        var image = new BufferedImage(4100, 4100, BufferedImage.TYPE_BYTE_GRAY);
        var output = new ByteArrayOutputStream();
        ImageIO.write(image, "png", output);
        assertThat(output.size()).isLessThan(2 * 1024 * 1024);

        var response =
                admin.postFile("/api/admin/settings/logo", "file", "bomb.png", "image/png", output.toByteArray());

        assertStatus(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(response.body()).contains("trop grande");
        assertThat(logoKey()).isNull();
    }

    @Test
    void editorAlwaysGets403EvenWithTooHeavyFile() {
        var editor = openSession("EDITOR").browser();

        var response = editor.postFile(
                "/api/admin/settings/logo", "file", "large.png", "image/png", new byte[3 * 1024 * 1024]);

        assertThat(response.status()).isEqualTo(403);
    }

    @Test
    void withoutSessionOrAsEditorUploadIsRejected() throws Exception {
        var bytes = image("png", 50, 50);

        assertThat(browser()
                        .postFile("/api/admin/settings/logo", "file", "a.png", "image/png", bytes)
                        .status())
                .isEqualTo(401);
        var editor = openSession("EDITOR").browser();
        assertThat(editor.postFile("/api/admin/settings/logo", "file", "a.png", "image/png", bytes)
                        .status())
                .isEqualTo(403);
        assertThat(logoKey()).isNull();
    }

    @Test
    void fileNamesDoNotInfluenceStorageKey() throws Exception {
        var admin = admin();

        admin.postFile("/api/admin/settings/logo", "file", "../../etc/passwd.png", "image/png", image("png", 50, 50));

        assertThat(logoKey()).matches(Pattern.compile("logo/[0-9a-f-]{36}\\.png"));
    }
}
