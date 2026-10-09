package mr.cjd.site.settings.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class PhoneNormalizerTests {

    private final PhoneNormalizer normalizer = new PhoneNormalizer();

    private ValueNormalizer.Result normalize(String raw) {
        return normalizer.normalize(SettingKey.DONATION_BANKILY, raw);
    }

    @Test
    void keepsTheEightDigitsWhateverThePresentation() {
        for (var input : new String[] {
            "22334455",
            "22 33 44 55",
            "22-33-44-55",
            "22.33.44.55",
            "+222 22 33 44 55",
            "+22222334455",
            "222 22 33 44 55"
        }) {
            assertThat(normalize(input).value()).as(input).isEqualTo("22334455");
        }
    }

    @Test
    void rejectsNumberWithoutEightDigits() {
        for (var input : new String[] {
            "2233445", "223344556", "22 33 44", "+222 2233445", "0022222334455", "abcdefgh", "22a33445"
        }) {
            var result = normalize(input);
            assertThat(result.isError()).as(input).isTrue();
            assertThat(result.error()).as(input).isEqualTo("Le numéro doit contenir 8 chiffres");
        }
    }

    @Test
    void rejectsNumberNotStartingWith2Or3Or4() {
        for (var input : new String[] {"12345678", "52345678", "02345678", "92345678"}) {
            assertThat(normalize(input).error()).as(input).isEqualTo("Le numéro doit commencer par 2, 3 ou 4");
        }
        for (var input : new String[] {"22345678", "33345678", "44345678"}) {
            assertThat(normalize(input).isError()).as(input).isFalse();
        }
    }

    @Test
    void groupsByPairsAndLeavesRestAsIs() {
        assertThat(PhoneNormalizer.group("22334455")).isEqualTo("22 33 44 55");
        assertThat(PhoneNormalizer.group(null)).isNull();
        assertThat(PhoneNormalizer.group("abc")).isEqualTo("abc");
    }
}
