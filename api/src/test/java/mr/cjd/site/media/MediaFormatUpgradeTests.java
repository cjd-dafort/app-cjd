package mr.cjd.site.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.security.MessageDigest;
import java.util.HexFormat;
import mr.cjd.site.media.domain.MediaFormatUpgradeAccess;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** SPEC 003.1 (R-05) : les médias d'avant la spec sont mis au nouveau format au démarrage, une seule fois. */
class MediaFormatUpgradeTests extends MediaIntegrationTest {

    @Autowired
    private MediaFormatUpgradeAccess upgrade;

    private static String fingerprint(String key) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(content(key)));
    }

    @Test
    @DisplayName("Une accroche en 3:2 et une action sans grand format sont reprises, puis plus rien")
    void oldMediaAreUpgradedOnce() throws Exception {
        var browser = openSession("EDITOR").browser();
        var hero = idDe(uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(1600, 1200)), "HERO"));
        var action = idDe(uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(1600, 1200)), "ACTION"));
        // État d'avant la SPEC 003.1 : versions d'accroche en 3:2, aucune version 16:9 pour l'action.
        jdbc.update(
                "update media set variants = jsonb_build_array(jsonb_build_object('width', 960, 'height', 640,"
                        + " 'format', 'jpg', 'key', '2026/01/old-r1-960.jpg', 'weight', 10)) where id = ?",
                hero);
        jdbc.update("update media set featured_variants = '[]' where id = ?", action);
        var original = jdbc.queryForObject("select original_key from media where id = ?", String.class, hero);
        var before = fingerprint(original);

        assertThat(upgrade.run()).isEqualTo(2);

        assertThat(jdbc.queryForObject("select revision from media where id = ?", Integer.class, hero))
                .isEqualTo(2);
        assertThat(jdbc.queryForObject("select variants::text from media where id = ?", String.class, hero))
                .contains("\"height\": 711");
        assertThat(jdbc.queryForObject("select featured_variants::text from media where id = ?", String.class, action))
                .contains("-r2-f960.jpg");
        assertThat(fingerprint(original)).as("original intact").isEqualTo(before);
        assertThat(upgrade.run()).as("idempotent").isZero();
        assertThat(auditLogActions()).doesNotContain("media.cropped");
    }

    @Test
    @DisplayName("SPEC 032 : une couverture recadrée en 3:2 est reprise en 12:7, centrée dans l'ancienne zone")
    void storedCropIsReducedToTheNewRatio() {
        var browser = openSession("EDITOR").browser();
        var news = idDe(uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(1600, 1200)), "NEWS"));
        jdbc.update(
                "update media set crop = '{\"x\":0,\"y\":0,\"w\":1200,\"h\":800}', variants = jsonb_build_array("
                        + "jsonb_build_object('width', 960, 'height', 640, 'format', 'jpg', 'key',"
                        + " '2026/01/old-r1-960.jpg', 'weight', 10)) where id = ?",
                news);

        assertThat(upgrade.run()).isEqualTo(1);

        assertThat(jdbc.queryForObject("select crop::text from media where id = ?", String.class, news))
                .contains("\"y\": 50")
                .contains("\"h\": 700");
        assertThat(upgrade.run()).isZero();
    }

    @Test
    @DisplayName("Un média dont l'original manque est journalisé sans bloquer les autres")
    void missingOriginalDoesNotBlockOthers() {
        var browser = openSession("EDITOR").browser();
        var broken = idDe(uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(1600, 1200)), "ACTION"));
        var fine = idDe(uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(1600, 1200)), "ACTION"));
        jdbc.update(
                "update media set featured_variants = '[]', original_key = 'private/2026/01/absent.jpg'"
                        + " where id = ?",
                broken);
        jdbc.update("update media set featured_variants = '[]' where id = ?", fine);

        assertThat(upgrade.run()).isEqualTo(1);

        assertThat(jdbc.queryForObject("select featured_variants::text from media where id = ?", String.class, fine))
                .contains("-f960");
    }
}
