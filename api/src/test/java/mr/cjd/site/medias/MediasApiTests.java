package mr.cjd.site.medias;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import mr.cjd.site.commun.Langue;
import mr.cjd.site.medias.api.MediasApi;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** L'API que les modules de contenu utilisent : image prête à afficher, jamais d'original privé. */
class MediasApiTests extends MediasIntegrationTest {

    @Autowired
    private MediasApi api;

    @Test
    void imagePubliqueListeLesVersionsAdaptees() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var id =
                idDe(envoyerPhoto(navigateur, FabriqueImages.jpeg(FabriqueImages.photoRealiste(4000, 3000)), "ACTION"));

        var image = api.image(id, Langue.FR);

        assertThat(image.srcsetWebp())
                .containsPattern(
                        "/media/\\d{4}/\\d{2}/" + id + "-r1-480\\.webp 480w, .*-960\\.webp 960w, .*-1600\\.webp 1600w");
        assertThat(image.srcsetJpeg())
                .contains("-480.jpg 480w")
                .contains("-960.jpg 960w")
                .contains("-1600.jpg 1600w");
        assertThat(image.src()).endsWith("-r1-960.jpg"); // JPEG médian de repli
        assertThat(image.largeur()).isEqualTo(960);
        assertThat(image.hauteur()).isEqualTo(640);
        assertThat(image.src() + image.srcsetWebp() + image.srcsetJpeg()).doesNotContain("prive");
    }

    @Test
    void emplacementDeRenvoieLEmplacementDuMediaOuVideSiInconnu() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var accroche = idDe(
                envoyerPhoto(navigateur, FabriqueImages.jpeg(FabriqueImages.photoRealiste(1200, 800)), "ACCROCHE"));
        var portrait =
                idDe(envoyerPhoto(navigateur, FabriqueImages.jpeg(FabriqueImages.photoRealiste(800, 800)), "PORTRAIT"));

        assertThat(api.emplacementDe(accroche)).contains("ACCROCHE");
        assertThat(api.emplacementDe(portrait)).contains("PORTRAIT");
        assertThat(api.emplacementDe(UUID.randomUUID())).isEmpty();
    }

    @Test
    void unMediaInconnuLeveUneExceptionClaire() {
        assertThatThrownBy(() -> api.image(UUID.randomUUID(), Langue.FR))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Média inconnu");
    }
}
