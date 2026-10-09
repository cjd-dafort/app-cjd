package mr.cjd.site.common;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class BilingualTextTests {

    @Test
    void requestedLanguageIsReturnedWithoutFallbackToOther() {
        var text = new BilingualText("Bonjour", null);

        assertThat(text.forLocale(Language.FR)).isEqualTo("Bonjour");
        assertThat(text.forLocale(Language.AR)).isNull(); // jamais le texte français à la place
    }

    @Test
    void isEmptyOnlyIfBothLanguagesAreMissing() {
        assertThat(BilingualText.EMPTY.empty()).isTrue();
        assertThat(new BilingualText(null, "مرحبا").empty()).isFalse();
        assertThat(new BilingualText("Bonjour", null).empty()).isFalse();
    }
}
