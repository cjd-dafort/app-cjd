package mr.cjd.site.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayInputStream;
import java.util.List;
import javax.imageio.ImageIO;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 003.1 US3 : une photo d'action a deux cadrages, carte 3:2 et « mise en avant » 16:9. */
class MediaFeaturedCropTests extends MediaIntegrationTest {

    private static String zone(String field, int x, int y, int w, int h) {
        return "\"%s\":{\"x\":%d,\"y\":%d,\"w\":%d,\"h\":%d}".formatted(field, x, y, w, h);
    }

    private static String body(int version, String... fields) {
        return "{\"version\":" + version + "," + String.join(",", fields) + "}";
    }

    private TestHttpClient.Reply photo(TestHttpClient browser, String slot) {
        return uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(2000, 1500)), slot);
    }

    private static List<String> featuredKeys() {
        return storedFiles().stream()
                .filter(c -> c.matches(".*-r\\d+-f\\d+\\.(jpg|webp)$"))
                .toList();
    }

    private static void assertSixteenByNine(List<String> keys) throws Exception {
        assertThat(keys).isNotEmpty();
        for (var key : keys.stream().filter(k -> k.endsWith(".jpg")).toList()) {
            var image = ImageIO.read(new ByteArrayInputStream(content(key)));
            assertThat(Math.abs(image.getHeight() - image.getWidth() * 9.0 / 16))
                    .as(key)
                    .isLessThanOrEqualTo(1.0);
        }
    }

    @Test
    @DisplayName("US3-4 : une photo d'action envoyée a déjà ses versions 16:9 centrées")
    void uploadedActionPhotoHasWideVersions() throws Exception {
        var created = photo(openSession("EDITOR").browser(), "ACTION");

        assertThat(created.body()).contains("\"featuredRatio\":\"16:9\"").contains("\"featuredCrop\":null");
        assertThat(featuredKeys()).allMatch(k -> k.contains("-r1-f"));
        assertSixteenByNine(featuredKeys());
    }

    @Test
    @DisplayName("US3-3 : les deux cadrages s'enregistrent en une fois, sous une seule nouvelle révision")
    void bothCropsAreSavedTogether() throws Exception {
        var browser = openSession("EDITOR").browser();
        var created = photo(browser, "ACTION");
        var before = storedFiles();

        var response = browser.patch(
                "/api/admin/media/" + idDe(created),
                body(versionDe(created), zone("crop", 0, 0, 1500, 1000), zone("featuredCrop", 100, 300, 1600, 900)));

        assertStatus(response, HttpStatus.OK);
        assertThat(response.body())
                .contains("\"revision\":2")
                .contains("\"featuredCrop\":{\"x\":100,\"y\":300,\"w\":1600,\"h\":900}");
        assertThat(featuredKeys()).allMatch(k -> k.contains("-r2-f"));
        assertSixteenByNine(featuredKeys());
        var publicNow =
                storedFiles().stream().filter(k -> !k.startsWith("private/")).toList();
        assertThat(publicNow).allMatch(k -> k.contains("-r2-")).doesNotContainAnyElementsOf(before);
        assertThat(auditLogActions().stream().filter("media.cropped"::equals).count())
                .isEqualTo(1);
    }

    @Test
    @DisplayName("Un cadrage de mise en avant est refusé hors photo d'action")
    void featuredCropOutsideActionIsRejected() {
        var browser = openSession("EDITOR").browser();
        var news = photo(browser, "NEWS");

        var response = browser.patch(
                "/api/admin/media/" + idDe(news), body(versionDe(news), zone("featuredCrop", 0, 0, 1600, 900)));

        assertStatus(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(response.body()).contains("\"field\":\"featuredCrop\"");
    }

    @Test
    @DisplayName("Un cadrage de mise en avant en 3:2, hors image ou illisible est refusé sans rien changer")
    void invalidFeaturedCropIsRejected() {
        var browser = openSession("EDITOR").browser();
        var created = photo(browser, "ACTION");
        var before = storedFiles();

        for (var field : List.of(
                zone("featuredCrop", 0, 0, 1500, 1000),
                zone("featuredCrop", 500, 0, 1600, 900),
                "\"featuredCrop\":{\"x\":\"a\"}")) {
            var response = browser.patch("/api/admin/media/" + idDe(created), body(versionDe(created), field));
            assertStatus(response, HttpStatus.UNPROCESSABLE_CONTENT);
            assertThat(response.body()).contains("\"field\":\"featuredCrop\"");
        }
        assertThat(storedFiles()).isEqualTo(before);
    }

    @Test
    @DisplayName("featuredCrop: null rétablit le 16:9 par défaut, centré dans la zone principale")
    void nullFeaturedCropRestoresCentering() {
        var browser = openSession("EDITOR").browser();
        var created = photo(browser, "ACTION");
        var cropped = browser.patch(
                "/api/admin/media/" + idDe(created), body(versionDe(created), zone("featuredCrop", 0, 0, 1600, 900)));
        assertStatus(cropped, HttpStatus.OK);

        var reset =
                browser.patch("/api/admin/media/" + idDe(created), body(versionDe(cropped), "\"featuredCrop\":null"));

        assertStatus(reset, HttpStatus.OK);
        assertThat(reset.body()).contains("\"featuredCrop\":null").contains("\"revision\":3");
    }

    @Test
    @DisplayName("La suppression d'une photo d'action efface aussi ses versions 16:9")
    void deletionRemovesWideVersions() {
        var browser = openSession("EDITOR").browser();
        var created = photo(browser, "ACTION");
        assertThat(featuredKeys()).isNotEmpty();

        assertStatus(browser.call("DELETE", "/api/admin/media/" + idDe(created), ""), HttpStatus.NO_CONTENT);

        assertThat(storedFiles()).isEmpty();
    }

    @Test
    void featuredCropRequiresSession() {
        var created = photo(openSession("EDITOR").browser(), "ACTION");

        var anonymous =
                browser().patch("/api/admin/media/" + idDe(created), body(0, zone("featuredCrop", 0, 0, 1600, 900)));

        assertThat(anonymous.status()).isEqualTo(401);
    }
}
