package mr.cjd.site.members.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** SPEC 022, US2-7 (T027) : montant en lettres sur le reçu. */
class AmountInWordsTests {

    @ParameterizedTest
    @CsvSource({
        "0, zéro",
        "1, un",
        "16, seize",
        "17, dix-sept",
        "20, vingt",
        "21, vingt et un",
        "22, vingt-deux",
        "61, soixante et un",
        "70, soixante-dix",
        "71, soixante et onze",
        "72, soixante-douze",
        "80, quatre-vingts",
        "81, quatre-vingt-un",
        "91, quatre-vingt-onze",
        "99, quatre-vingt-dix-neuf",
        "100, cent",
        "101, cent un",
        "200, deux cents",
        "201, deux cent un",
        "280, deux cent quatre-vingts",
        "1000, mille",
        "1001, mille un",
        "1500, mille cinq cents",
        "2000, deux mille",
        "80000, quatre-vingt mille",
        "200000, deux cent mille",
        "1000000, un million",
        "80000000, quatre-vingts millions",
        "2000201, deux millions deux cent un"
    })
    void writesFrenchNumbers(long amount, String words) {
        assertThat(AmountInWords.of(amount)).isEqualTo(words);
    }

    @Test
    void refusesOutOfRangeAmounts() {
        assertThatThrownBy(() -> AmountInWords.of(-1)).isInstanceOf(IllegalArgumentException.class);
    }
}
