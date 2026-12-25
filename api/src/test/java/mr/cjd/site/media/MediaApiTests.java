package mr.cjd.site.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import mr.cjd.site.common.Language;
import mr.cjd.site.media.api.MediaApi;
import org.junit.jupiter.api.DisplayName;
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
    @DisplayName("SPEC 015.1 : printImage rend le plus grand JPEG ; rien pour un SVG, un fichier perdu ou un inconnu")
    void printImageIsTheLargestJpeg() throws Exception {
        var browser = openSession("EDITOR").browser();
        var photo = idDe(uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(4000, 3000)), "ACTION"));
        var svg = idDe(send(browser, ImageFactory.cleanSvg(), "logo.svg", "image/svg+xml", "PARTNER_LOGO"));

        var largest =
                storedFiles().stream().filter(f -> f.endsWith("-r1-1600.jpg")).findFirst();

        assertThat(api.printImage(photo)).contains(content(largest.orElseThrow()));
        assertThat(api.printImage(svg)).isEmpty();
        assertThat(api.printImage(UUID.randomUUID())).isEmpty();
        java.nio.file.Files.delete(path(largest.orElseThrow()));
        assertThat(api.printImage(photo)).isEmpty();
    }

    @Test
    void unknownMediaThrowsClearException() {
        assertThatThrownBy(() -> api.image(UUID.randomUUID(), Language.FR))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Média inconnu");
    }

    @Test
    @DisplayName("SPEC 003.1 : featuredImage donne l'image 16:9 d'une action, rien pour une actualité ou un inconnu")
    void featuredImageOnlyForActions() {
        var browser = openSession("EDITOR").browser();
        var action = idDe(uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(4000, 3000)), "ACTION"));
        var news = idDe(uploadPhoto(browser, ImageFactory.jpeg(ImageFactory.realisticPhoto(4000, 3000)), "NEWS"));

        var wide = api.featuredImage(action, Language.FR).orElseThrow();

        assertThat(wide.src()).endsWith("-r1-f960.jpg");
        assertThat(wide.width()).isEqualTo(960);
        assertThat(wide.height()).isEqualTo(540);
        assertThat(wide.srcsetWebp()).contains("-r1-f1600.webp 1600w");
        assertThat(api.image(action, Language.FR).src()).endsWith("-r1-960.jpg"); // l'image 3:2 ne change pas
        assertThat(api.featuredImage(news, Language.FR)).isEmpty();
        assertThat(api.featuredImage(UUID.randomUUID(), Language.FR)).isEmpty();
    }
}
