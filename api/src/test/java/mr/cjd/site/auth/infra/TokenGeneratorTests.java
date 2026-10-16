package mr.cjd.site.auth.infra;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashSet;
import org.junit.jupiter.api.Test;

class TokenGeneratorTests {

    private final TokenGenerator generator = new TokenGenerator();

    @Test
    void tokenIsFortyThreeBase64urlCharactersWithoutPadding() {
        assertThat(generator.generate()).matches("[A-Za-z0-9_-]{43}");
    }

    @Test
    void tokensAreDifferent() {
        var tokens = new HashSet<String>();
        for (int i = 0; i < 1000; i++) {
            tokens.add(generator.generate());
        }
        assertThat(tokens).hasSize(1000);
    }

    @Test
    void hashIsThirtyTwoBytesStableAndDifferentFromToken() {
        var token = generator.generate();
        assertThat(generator.hash(token)).hasSize(32).isEqualTo(generator.hash(token));
        assertThat(generator.hash(token)).isNotEqualTo(generator.hash(generator.generate()));
    }
}
