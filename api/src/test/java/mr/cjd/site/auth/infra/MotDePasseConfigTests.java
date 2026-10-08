package mr.cjd.site.auth.infra;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

class MotDePasseConfigTests {

    private final PasswordEncoder encodeur = new MotDePasseConfig().encodeurMotDePasse();

    @Test
    void leHashEstEnArgon2idParDefaut() {
        var hash = encodeur.encode("un-mot-de-passe-long");
        assertThat(hash).startsWith("{argon2}");
        assertThat(encodeur.matches("un-mot-de-passe-long", hash)).isTrue();
        assertThat(encodeur.matches("autre-mot-de-passe", hash)).isFalse();
    }

    @Test
    void unHashBcryptRestePossibleAVerifier() {
        var hash = "{bcrypt}" + new BCryptPasswordEncoder().encode("ancien-mot-de-passe");
        assertThat(encodeur.matches("ancien-mot-de-passe", hash)).isTrue();
    }
}
