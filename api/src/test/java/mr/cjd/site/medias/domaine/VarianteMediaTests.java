package mr.cjd.site.medias.domaine;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class VarianteMediaTests {

    @Test
    void uneVersionPubliqueValideEstAcceptee() {
        var v = new VarianteMedia(960, 640, "webp", "2026/10/abc-r1-960.webp", 71200);
        assertThat(v.cle()).doesNotStartWith("prive/");
    }

    @Test
    void uneCleDuDossierPriveEstRefusee() {
        assertThatThrownBy(() -> new VarianteMedia(960, 640, "jpg", "prive/2026/10/abc.jpg", 10))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void unFormatInconnuEstRefuse() {
        assertThatThrownBy(() -> new VarianteMedia(960, 640, "gif", "2026/10/abc.gif", 10))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
