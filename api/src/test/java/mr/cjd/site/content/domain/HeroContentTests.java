package mr.cjd.site.content.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import mr.cjd.site.common.BilingualText;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class HeroContentTests {

    private final JsonMapper json = JsonMapper.builder().build();

    @Test
    void jsonRoundTripKeepsContent() throws Exception {
        var photo = UUID.randomUUID();
        var content = new HeroContent(
                new BilingualText("Aidons chaque élève", "لنساعد"),
                new BilingualText("réussir", null),
                BilingualText.EMPTY,
                new BilingualText("Faire un don", "تبرّع"),
                null,
                photo);

        var reread = json.readValue(json.writeValueAsString(content), HeroContent.class);

        assertThat(reread).isEqualTo(content);
    }

    @Test
    void missingOrNullKeyIsEmptyField() throws Exception {
        var reread = json.readValue("{\"title\":{\"fr\":\"Titre\"},\"intro\":null}", HeroContent.class);

        assertThat(reread.title()).isEqualTo(new BilingualText("Titre", null));
        assertThat(reread.intro()).isEqualTo(BilingualText.EMPTY);
        assertThat(reread.button1()).isEqualTo(BilingualText.EMPTY);
        assertThat(reread.photoId()).isNull();
    }

    @Test
    void emptyOnlyIfNothingIsFilled() {
        assertThat(HeroContent.EMPTY.empty()).isTrue();
        assertThat(new HeroContent(null, null, null, null, null, UUID.randomUUID()).empty())
                .isFalse();
        assertThat(new HeroContent(new BilingualText(null, "x"), null, null, null, null, null).empty())
                .isFalse();
    }

    @Test
    void textReturnsRightField() {
        var content = new HeroContent(
                new BilingualText("t", null),
                new BilingualText("m", null),
                new BilingualText("i", null),
                new BilingualText("b1", null),
                new BilingualText("b2", null),
                null);

        for (var field : HeroFields.values()) {
            assertThat(content.text(field).fr()).isNotNull();
        }
        assertThat(content.text(HeroFields.BUTTON2).fr()).isEqualTo("b2");
    }
}
