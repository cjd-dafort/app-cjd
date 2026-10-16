package mr.cjd.site.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import mr.cjd.site.common.Language;
import mr.cjd.site.media.api.MediaApi;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** L'API que les modules de contenu utilisent : image prête à afficher, jamais d'original privé. */
class MediaApiTests extends MediaIntegrationTest {

    @Autowired
    private MediaApi api;

    @Test
    void publicImageListsAdaptedVersions() {
        var browser = openSession("EDITOR").browser();
        var id = idDe(uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(4000, 3000)), "ACTION"));

        var image = api.image(id, Language.FR);

        assertThat(image.srcsetWebp())
                .containsPattern(
                        "/media/\\d{4}/\\d{2}/" + id + "-r1-480\\.webp 480w, .*-960\\.webp 960w, .*-1600\\.webp 1600w");
        assertThat(image.srcsetJpeg())
                .contains("-480.jpg 480w")
                .contains("-960.jpg 960w")
                .contains("-1600.jpg 1600w");
        assertThat(image.src()).endsWith("-r1-960.jpg"); // JPEG médian de repli
        assertThat(image.width()).isEqualTo(960);
        assertThat(image.height()).isEqualTo(640);
        assertThat(image.src() + image.srcsetWebp() + image.srcsetJpeg()).doesNotContain("privateItem");
    }

    @Test
    void slotOfReturnsMediaSlotOrEmptyIfUnknown() {
        var browser = openSession("EDITOR").browser();
        var hero = idDe(uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(1200, 800)), "HERO"));
        var portrait = idDe(uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(800, 800)), "PORTRAIT"));

        assertThat(api.slotOf(hero)).contains("HERO");
        assertThat(api.slotOf(portrait)).contains("PORTRAIT");
        assertThat(api.slotOf(UUID.randomUUID())).isEmpty();
    }

    @Test
    void unknownMediaThrowsClearException() {
        assertThatThrownBy(() -> api.image(UUID.randomUUID(), Language.FR))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Média inconnu");
    }
}
