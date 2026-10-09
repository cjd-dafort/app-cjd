package mr.cjd.site.media.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class MediaVariantTests {

    @Test
    void validPublicVersionIsAccepted() {
        var v = new MediaVariant(960, 640, "webp", "2026/10/abc-r1-960.webp", 71200);
        assertThat(v.key()).doesNotStartWith("private/");
    }

    @Test
    void privateFolderKeyIsRejected() {
        assertThatThrownBy(() -> new MediaVariant(960, 640, "jpg", "private/2026/10/abc.jpg", 10))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void unknownFormatIsRejected() {
        assertThatThrownBy(() -> new MediaVariant(960, 640, "gif", "2026/10/abc.gif", 10))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
