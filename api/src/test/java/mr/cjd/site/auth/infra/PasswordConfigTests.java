package mr.cjd.site.auth.infra;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

class PasswordConfigTests {

    private final PasswordEncoder encoder = new PasswordConfig().passwordEncoder();

    @Test
    void hashIsArgon2idByDefault() {
        var hash = encoder.encode("un-mot-de-passe-long");
        assertThat(hash).startsWith("{argon2}");
        assertThat(encoder.matches("un-mot-de-passe-long", hash)).isTrue();
        assertThat(encoder.matches("autre-mot-de-passe", hash)).isFalse();
    }

    @Test
    void bcryptHashStillVerifies() {
        var hash = "{bcrypt}" + new BCryptPasswordEncoder().encode("ancien-mot-de-passe");
        assertThat(encoder.matches("ancien-mot-de-passe", hash)).isTrue();
    }
}
