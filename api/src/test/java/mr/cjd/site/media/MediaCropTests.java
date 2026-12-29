package mr.cjd.site.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.Color;
import java.io.ByteArrayInputStream;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import javax.imageio.ImageIO;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US3 : recadrage au ratio de l'emplacement, rejouable depuis l'original, sans jamais l'altérer. */
class MediaCropTests extends MediaIntegrationTest {

    private static String zone(int x, int y, int l, int h) {
        return "\"crop\":{\"x\":%d,\"y\":%d,\"w\":%d,\"h\":%d}".formatted(x, y, l, h);
    }

    private static String body(int version, String fields) {
        return "{\"version\":" + version + "," + fields + "}";
    }

    private TestHttpClient.Reply photo(TestHttpClient browser, String slot, int width, int height) {
        return uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(width, height)), slot);
    }

    private static String fingerprint(String key) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(content(key)));
    }

    private static List<String> publicKeys() {
        return storedFiles().stream().filter(c -> !c.startsWith("private/")).toList();
    }

    private static String originalKey() {
        return storedFiles().stream()
                .filter(c -> c.startsWith("private/") && !c.endsWith("-apercu.jpg"))
                .findFirst()
                .orElseThrow();
    }

    @Test
    void ratiosImposedBySlotAreRespected() {
        var browser = openSession("EDITOR").browser();
        var action = photo(browser, "ACTION", 1600, 1200);
        var portrait = photo(browser, "PORTRAIT", 1600, 1200);

        // 12:7 accepté pour une action ; refusé pour un portrait (1:1), et inversement.
        assertStatus(
                browser.patch("/api/admin/media/" + idDe(action), body(versionDe(action), zone(100, 100, 900, 525))),
                HttpStatus.OK);
        assertStatus(
                browser.patch("/api/admin/media/" + idDe(portrait), body(versionDe(portrait), zone(0, 0, 900, 900))),
                HttpStatus.OK);
        var wrong = browser.patch(
                "/api/admin/media/" + idDe(portrait), body(versionDe(portrait) + 1, zone(0, 0, 900, 525)));
        assertStatus(wrong, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(wrong.body()).contains("\"field\":\"crop\"").contains("1:1");
        var square =
                browser.patch("/api/admin/media/" + idDe(action), body(versionDe(action) + 1, zone(0, 0, 600, 600)));
        assertStatus(square, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(square.body()).contains("12:7");
    }

    @Test
    void cropProducesNewRevisionAndLeavesOriginalIntact() throws Exception {
        var browser = openSession("EDITOR").browser();
        var created = photo(browser, "ACTION", 2000, 1500);
        var id = idDe(created);
        var original = originalKey();
        var fingerprintBefore = fingerprint(original);
        var before = publicKeys();
        assertThat(before).allMatch(c -> c.contains("-r1-"));

        var response = browser.patch("/api/admin/media/" + id, body(versionDe(created), zone(200, 100, 1200, 700)));

        assertStatus(response, HttpStatus.OK);
        assertThat(response.body())
                .contains("\"revision\":2")
                .contains("\"crop\":{\"x\":200,\"y\":100,\"w\":1200,\"h\":700}");
        assertThat(fingerprint(original)).as("l'original n'est jamais altéré").isEqualTo(fingerprintBefore);
        var after = publicKeys();
        assertThat(after).isNotEmpty().allMatch(c -> c.contains("-r2-")); // anciennes versions supprimées
        assertThat(after).doesNotContainAnyElementsOf(before); // FR-007 : un nouveau nom pour un nouveau contenu
        // Chaque version décrite en base existe sur le disque.
        for (var key : after) {
            assertThat(path(key)).exists();
        }
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void versionsAreRegeneratedFromOriginalAndChosenArea() throws Exception {
        var browser = openSession("EDITOR").browser();
        // 1200 × 800 : un repère rouge en haut à gauche (300 × 200) et bleu en haut à droite.
        var created = uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.withPlaceholder(1200, 800)), "ACTION");

        var response =
                browser.patch("/api/admin/media/" + idDe(created), body(versionDe(created), zone(0, 0, 300, 175)));

        assertStatus(response, HttpStatus.OK);
        var jpeg = publicKeys().stream()
                .filter(c -> c.endsWith(".jpg") && !c.contains("-r2-f")) // hors versions « mise en avant » (16:9)
                .findFirst()
                .orElseThrow();
        var image = ImageIO.read(new ByteArrayInputStream(content(jpeg)));
        assertThat(image.getWidth()).isEqualTo(300); // zone plus étroite que 480 px : une seule version
        var center = new Color(image.getRGB(image.getWidth() / 2, image.getHeight() / 2));
        assertThat(center.getRed()).isGreaterThan(180);
        assertThat(center.getGreen()).isLessThan(90); // la zone choisie est bien le coin rouge de l'original
    }

    @Test
    void cropOutsideImageOrTooSmallIsRejectedWithoutChangingAnything() {
        var browser = openSession("EDITOR").browser();
        var created = photo(browser, "ACTION", 1200, 800);
        var id = idDe(created);
        var before = storedFiles();

        for (var zone :
                List.of(zone(900, 0, 600, 350), zone(0, 600, 600, 350), zone(-1, 0, 600, 350), zone(0, 0, 30, 20))) {
            var response = browser.patch("/api/admin/media/" + id, body(versionDe(created), zone));
            assertStatus(response, HttpStatus.UNPROCESSABLE_CONTENT);
            assertThat(response.body()).contains("\"field\":\"crop\"");
        }
        var unreadable = browser.patch("/api/admin/media/" + id, body(versionDe(created), "\"crop\":{\"x\":\"a\"}"));
        assertStatus(unreadable, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(storedFiles()).isEqualTo(before);
    }

    @Test
    void clearingCropRestoresCentering() {
        var browser = openSession("EDITOR").browser();
        var created = photo(browser, "ACTION", 1200, 800);
        var id = idDe(created);
        var cropped = browser.patch("/api/admin/media/" + id, body(versionDe(created), zone(0, 0, 900, 525)));
        assertStatus(cropped, HttpStatus.OK);

        var reset = browser.patch("/api/admin/media/" + id, body(versionDe(cropped), "\"crop\":null"));

        assertStatus(reset, HttpStatus.OK);
        assertThat(reset.body()).contains("\"crop\":null").contains("\"revision\":3");
        assertThat(publicKeys()).isNotEmpty().allMatch(c -> c.contains("-r3-"));
    }

    @Test
    void requestingSameCropAgainChangesNothing() {
        var browser = openSession("EDITOR").browser();
        var created = photo(browser, "ACTION", 1200, 800);
        var id = idDe(created);
        var first = browser.patch("/api/admin/media/" + id, body(versionDe(created), zone(0, 0, 900, 525)));
        var before = storedFiles();

        var second = browser.patch("/api/admin/media/" + id, body(versionDe(first), zone(0, 0, 900, 525)));

        assertStatus(second, HttpStatus.OK);
        assertThat(second.body()).contains("\"revision\":2");
        assertThat(storedFiles()).isEqualTo(before);
        assertThat(auditLogActions().stream().filter("media.cropped"::equals).count())
                .isEqualTo(1);
    }

    @Test
    void versionConflictLeavesNoExtraFile() {
        var marie = openSession("EDITOR").browser();
        var omar = openSession("EDITOR").browser();
        var created = photo(marie, "ACTION", 1200, 800);
        var id = idDe(created);
        int version = versionDe(created);
        assertStatus(marie.patch("/api/admin/media/" + id, body(version, zone(0, 0, 900, 525))), HttpStatus.OK);
        var before = storedFiles();

        var losing = omar.patch("/api/admin/media/" + id, body(version, zone(100, 100, 600, 350)));

        assertStatus(losing, HttpStatus.CONFLICT);
        assertThat(storedFiles()).isEqualTo(before);
    }

    @Test
    void cropIsAuditedWithoutDescriptionText() {
        var editor = openSession("EDITOR");
        var created = photo(editor.browser(), "ACTION", 1200, 800);

        assertStatus(
                editor.browser()
                        .patch("/api/admin/media/" + idDe(created), body(versionDe(created), zone(0, 0, 900, 525))),
                HttpStatus.OK);

        assertThat(auditLogActions())
                .contains("media.uploaded", "media.cropped")
                .doesNotContain("media.described");
        assertThat(jdbc.queryForObject("select user_id from audit_log where action = 'media.cropped'", UUID.class))
                .isEqualTo(editor.id());
    }

    // ------------------------------------------------------------------ SPEC 003.1 : bannière d'accueil en 27:20

    @Test
    @DisplayName("SPEC 003.1 US1-1 : une accroche se recadre en 27:20 et ses versions sont en 27:20")
    void heroIsCroppedToItsRatio() throws Exception {
        var browser = openSession("EDITOR").browser();
        var created = photo(browser, "HERO", 2000, 1500);
        assertThat(created.body()).contains("\"ratio\":\"27:20\"").contains("\"featuredRatio\":null");
        var original = originalKey();
        var fingerprintBefore = fingerprint(original);

        var response = browser.patch(
                "/api/admin/media/" + idDe(created), body(versionDe(created), zone(100, 200, 1350, 1000)));

        assertStatus(response, HttpStatus.OK);
        assertThat(response.body()).contains("\"revision\":2");
        assertThat(fingerprint(original)).as("SC-002 : original intact").isEqualTo(fingerprintBefore);
        for (var key : publicKeys()) {
            var image = ImageIO.read(new ByteArrayInputStream(content(key.replace(".webp", ".jpg"))));
            assertThat(Math.abs(image.getHeight() - image.getWidth() * 20.0 / 27))
                    .as(key)
                    .isLessThanOrEqualTo(1.0);
        }
    }

    @Test
    @DisplayName("SPEC 003.1 : un cadrage 3:2 sur une accroche est refusé (format 27:20)")
    void heroRejectsThreeByTwo() {
        var browser = openSession("EDITOR").browser();
        var created = photo(browser, "HERO", 2000, 1500);

        var response =
                browser.patch("/api/admin/media/" + idDe(created), body(versionDe(created), zone(0, 0, 900, 600)));

        assertStatus(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(response.body()).contains("\"field\":\"crop\"").contains("27:20");
    }

    @Test
    @DisplayName("SPEC 003.1 : une couverture d'actualité est en 12:7")
    void newsIsCroppedTwelveBySeven() {
        var browser = openSession("EDITOR").browser();
        var created = photo(browser, "NEWS", 2000, 1500);
        assertThat(created.body()).contains("\"ratio\":\"12:7\"");

        assertStatus(
                browser.patch("/api/admin/media/" + idDe(created), body(versionDe(created), zone(0, 0, 1500, 875))),
                HttpStatus.OK);
    }
}
