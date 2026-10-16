package mr.cjd.site.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US4 : logos vectoriels acceptés sur les logos seulement, toujours assainis (FR-008, SC-005). */
class MediaSvgTests extends MediaIntegrationTest {

    private TestHttpClient editor() {
        return openSession("EDITOR").browser();
    }

    private static String storedSvg() {
        return new String(
                content(storedFiles().stream()
                        .filter(c -> c.endsWith(".svg"))
                        .findFirst()
                        .orElseThrow()),
                StandardCharsets.UTF_8);
    }

    @Test
    void svgIsAcceptedOnLogo() {
        for (var slot : new String[] {"PARTNER_LOGO", "CLUB_LOGO"}) {
            var browser = slot.equals("CLUB_LOGO") ? openSession("ADMIN").browser() : editor();

            var response = send(browser, ImageFactory.cleanSvg(), "logo.svg", "image/svg+xml", slot);

            assertStatus(response, HttpStatus.CREATED);
            assertThat(response.body())
                    .contains("\"typeMime\":\"image/svg+xml\"")
                    .contains("\"format\":\"svg\"")
                    .contains("\"width\":100")
                    .contains("\"previewComplete\":null")
                    .containsPattern("\"preview\":\"/media/\\d{4}/\\d{2}/[0-9a-f-]{36}-r1\\.svg\"");
        }
        // Un seul fichier par SVG : le SVG assaini ; ni original privé, ni versions raster, ni aperçu complet.
        var keys = storedFiles();
        assertThat(keys).hasSize(2).allMatch(c -> c.endsWith("-r1.svg")).noneMatch(c -> c.startsWith("private/"));
        assertThat(jdbc.queryForObject("select count(*) from media where original_key is null", Integer.class))
                .isEqualTo(2);
    }

    @Test
    void svgOnContentPhotoIsRejected() {
        var browser = editor();
        for (var slot : new String[] {"HERO", "ACTION", "NEWS", "PORTRAIT"}) {
            var response = send(browser, ImageFactory.cleanSvg(), "logo.svg", "image/svg+xml", slot);

            assertStatus(response, HttpStatus.UNPROCESSABLE_CONTENT);
            assertThat(response.body()).as(slot).contains("Le format SVG est réservé aux logos.");
        }
        assertThat(storedFiles()).isEmpty();
    }

    @Test
    void noServedSvgContainsActiveCode() {
        var browser = editor();
        for (var trap : ImageFactory.svgTraps().entrySet()) {
            var response =
                    send(browser, trap.getValue().content(), trap.getKey() + ".svg", "image/svg+xml", "PARTNER_LOGO");

            assertStatus(response, HttpStatus.CREATED);
            assertThat(storedSvg())
                    .as(trap.getKey())
                    .doesNotContainIgnoringCase(trap.getValue().forbidden());
            jdbc.update("delete from media");
            storedFiles().forEach(c -> path(c).toFile().delete());
        }
    }

    @Test
    void xmlAttacksAndNonSvgFilesAreRejected() {
        var browser = editor();
        for (var attaque : ImageFactory.svgAttaquesXml().entrySet()) {
            var response = send(browser, attaque.getValue(), "x.svg", "image/svg+xml", "PARTNER_LOGO");

            assertThat(response.status()).as(attaque.getKey()).isIn(415, 422);
        }
        var large = ("<svg xmlns=\"http://www.w3.org/2000/svg\"><title>" + "a".repeat(600 * 1024) + "</title></svg>")
                .getBytes(StandardCharsets.UTF_8);
        var too = send(browser, large, "large.svg", "image/svg+xml", "PARTNER_LOGO");
        assertStatus(too, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(too.body()).contains("500 Ko");
        assertThat(storedFiles()).isEmpty();
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isZero();
    }

    @Test
    void svgCannotBeCroppedButCanBeDescribed() {
        var browser = editor();
        var created = send(browser, ImageFactory.cleanSvg(), "logo.svg", "image/svg+xml", "PARTNER_LOGO");
        var id = idDe(created);

        var crop = browser.patch(
                "/api/admin/media/" + id,
                "{\"version\":" + versionDe(created) + ",\"crop\":{\"x\":0,\"y\":0,\"w\":50,\"h\":50}}");
        assertStatus(crop, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(crop.body()).contains("ne se recadre pas");

        var description = browser.patch(
                "/api/admin/media/" + id,
                "{\"version\":" + versionDe(created) + ",\"altFr\":\"Logo du partenaire\",\"altAr\":\"شعار الشريك\"}");
        assertStatus(description, HttpStatus.OK);
        assertThat(description.body()).contains("\"altFr\":\"Logo du partenaire\"");
    }

    @Test
    void publicImageOfSvgHasOnlyOneSrc() {
        var browser = editor();
        var id = idDe(send(browser, ImageFactory.cleanSvg(), "logo.svg", "image/svg+xml", "PARTNER_LOGO"));

        var image = apiImage(id);

        assertThat(image.src()).matches("/media/\\d{4}/\\d{2}/" + id + "-r1\\.svg");
        assertThat(image.srcsetWebp()).isEmpty();
        assertThat(image.srcsetJpeg()).isEmpty();
        assertThat(image.width()).isEqualTo(100);
    }

    @org.springframework.beans.factory.annotation.Autowired
    private mr.cjd.site.media.api.MediaApi api;

    private mr.cjd.site.media.api.PublicImage apiImage(java.util.UUID id) {
        return api.image(id, mr.cjd.site.common.Language.FR);
    }
}
