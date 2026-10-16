package mr.cjd.site.settings.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class TextNormalizerTests {

    private final TextNormalizer normalizer = new TextNormalizer();

    @Test
    void trimsWhitespace() {
        assertThat(normalize(SettingKey.DONATION_BENEFICIARY, "  Club  ").value())
                .isEqualTo("Club");
    }

    @Test
    void rejectsTextOverTwoHundredCharacters() {
        var result = normalize(SettingKey.DONATION_BENEFICIARY, "a".repeat(201));
        assertThat(result.error()).isEqualTo("Texte trop long (200 caractères maximum)");
        assertThat(normalize(SettingKey.DONATION_BENEFICIARY, "a".repeat(200)).isError())
                .isFalse();
    }

    @Test
    void accepts300CharactersForHeadquarters() {
        assertThat(normalize(SettingKey.HEADQUARTERS_FR, "a".repeat(300)).isError())
                .isFalse();
        assertThat(normalize(SettingKey.HEADQUARTERS_AR, "a".repeat(301)).error())
                .isEqualTo("Texte trop long (300 caractères maximum)");
    }

    @Test
    void rejectsControlCharacters() {
        for (var input : new String[] {"ligne1\nligne2", "a\tb", "a\u0000b", "a\rb"}) {
            assertThat(normalize(SettingKey.HEADQUARTERS_FR, input).error())
                    .as(input)
                    .isEqualTo("Le texte contient des caractères non autorisés");
        }
    }

    private ValueNormalizer.Result normalize(SettingKey key, String raw) {
        return normalizer.normalize(key, raw);
    }
}
