package mr.cjd.site.content.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class InputNormalizerTests {

    @Test
    void eTypedAsTwoCharactersBecomesSingleE() {
        var decomposed = "réussir"; // e + accent combinant
        var result = InputNormalizer.normalize(decomposed);

        assertThat(result.value()).isEqualTo("réussir");
        assertThat(result.value().codePointCount(0, result.value().length())).isEqualTo(7);
    }

    @Test
    void edgeWhitespaceIsRemovedAndMultipleBlanksReduced() {
        assertThat(InputNormalizer.normalize("  a \n b\t\tc ").value()).isEqualTo("a b c");
        assertThat(InputNormalizer.normalize("a  b").value()).isEqualTo("a b"); // espaces insécables
    }

    @Test
    void emptyOrBlankValueBecomesNull() {
        assertThat(InputNormalizer.normalize(null).value()).isNull();
        assertThat(InputNormalizer.normalize("").value()).isNull();
        assertThat(InputNormalizer.normalize("   \n ").value()).isNull();
        assertThat(InputNormalizer.normalize("   ").forbidden()).isFalse();
    }

    @Test
    void invisibleBidirectionalFormattingCharactersAreRejected() {
        for (var forbidden : new String[] {"a‮b", "a‪b", "a⁦b", "a⁩b", "a\u0000b", "a\u0007b"}) {
            var result = InputNormalizer.normalize(forbidden);
            assertThat(result.forbidden()).as(forbidden).isTrue();
            assertThat(result.value()).isNull();
        }
    }

    @Test
    void simpleDirectionMarksAreTolerated() {
        assertThat(InputNormalizer.normalize("نص‏").forbidden()).isFalse();
    }

    @Test
    void lengthIsCountedInCodePoints() {
        assertThat(InputNormalizer.length(null)).isZero();
        assertThat(InputNormalizer.length("réussir")).isEqualTo(7);
        assertThat(InputNormalizer.length("😀")).isEqualTo(1); // un seul point de code hors plan de base
        // lettre arabe avec voyelle brève : deux points de code (comme le compteur de l'écran)
        assertThat(InputNormalizer.length("بَ")).isEqualTo(2);
    }
}
