package mr.cjd.site.cards;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashSet;
import mr.cjd.site.cards.domain.VerificationCode;
import org.junit.jupiter.api.Test;

/** SPEC 021, FR-005 : code de 12 symboles Crockford, normalisation de la saisie. */
class VerificationCodeTests {

    @Test
    void generatesTwelveCrockfordSymbols() {
        var seen = new HashSet<String>();
        for (int i = 0; i < 1000; i++) {
            var code = VerificationCode.generate();
            assertThat(code).matches("[0-9A-HJKMNP-TV-Z]{12}");
            seen.add(code);
        }
        assertThat(seen).hasSize(1000);
    }

    @Test
    void displaysWithDashes() {
        assertThat(VerificationCode.display("K7QF3M9PX2TA")).isEqualTo("K7QF-3M9P-X2TA");
    }

    @Test
    void normalizesFreeInput() {
        assertThat(VerificationCode.normalize("k7qf-3m9p-x2ta")).contains("K7QF3M9PX2TA");
        assertThat(VerificationCode.normalize(" K7QF 3M9P X2TA ")).contains("K7QF3M9PX2TA");
        assertThat(VerificationCode.normalize("K7QF-3M9P-X2TO")).contains("K7QF3M9PX2T0");
        assertThat(VerificationCode.normalize("i7qf-3m9p-x2tl")).contains("17QF3M9PX2T1");
        assertThat(VerificationCode.normalize("K7QF-3M9P")).isEmpty();
        assertThat(VerificationCode.normalize("K7QF-3M9P-X2TU")).isEmpty();
        assertThat(VerificationCode.normalize(null)).isEmpty();
        assertThat(VerificationCode.normalize("<script>")).isEmpty();
    }
}
