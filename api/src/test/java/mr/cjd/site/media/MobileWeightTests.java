package mr.cjd.site.media;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SC-001 : une photo de téléphone de plusieurs Mo est servie sur mobile en moins de 150 Ko. */
class MobileWeightTests extends MediaIntegrationTest {

    @Test
    void fiveMbPhotoIsServedUnder150KbOnMobile() {
        // ~12 Mpx avec un grain de capteur marqué, comme un téléphone : le fichier d'origine pèse plusieurs Mo.
        var photo = ImageFactory.jpeg(ImageFactory.realisticPhoto(4000, 3000, 24), 0.95f);
        assertThat(photo.length).as("la photo d'essai est un vrai cas lourd").isGreaterThan(4 * 1024 * 1024);
        var browser = openSession("EDITOR").browser();

        long start = System.nanoTime();
        var response = send(browser, photo, "IMG_0001.jpg", "image/jpeg", "ACTION");
        long seconds = (System.nanoTime() - start) / 1_000_000_000L;

        assertStatus(response, HttpStatus.CREATED);
        // Objectif de 4 s sur le VPS ; l'intégration continue est plus lente, d'où une assertion large.
        assertThat(seconds).as("temps de traitement en secondes").isLessThan(10);
        // Sur mobile (390 px, écran ×2 → 780 px utiles) le navigateur choisit la version de 960 px.
        var keys = storedFiles();
        var webp960 =
                keys.stream().filter(c -> c.endsWith("-960.webp")).findFirst().orElseThrow();
        var jpeg960 =
                keys.stream().filter(c -> c.endsWith("-960.jpg")).findFirst().orElseThrow();
        assertThat(content(webp960).length).as("WebP 960 px").isLessThan(150 * 1024);
        assertThat(content(jpeg960).length).as("JPEG 960 px (repli)").isLessThan(150 * 1024);
    }
}
