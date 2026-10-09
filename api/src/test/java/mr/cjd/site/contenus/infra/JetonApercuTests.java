package mr.cjd.site.contenus.infra;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

class JetonApercuTests {

    private static final String SECRET = "0123456789abcdef0123456789abcdef-secret-de-test";
    private static final Instant T0 = Instant.parse("2026-10-09T10:00:00Z");

    private static JetonApercu jeton(String secret, Instant maintenant, MockEnvironment env) {
        return new JetonApercu(secret, Duration.ofMinutes(10), Clock.fixed(maintenant, ZoneOffset.UTC), env);
    }

    private static JetonApercu jeton(Instant maintenant) {
        return jeton(SECRET, maintenant, new MockEnvironment());
    }

    private static String signer(String secret, String charge) throws Exception {
        var mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        var octets = charge.getBytes(StandardCharsets.UTF_8);
        var b64 = Base64.getUrlEncoder().withoutPadding();
        return b64.encodeToString(octets) + "." + b64.encodeToString(mac.doFinal(octets));
    }

    @Test
    void unJetonCreeEstValideJusquAExpiration() {
        var jetons = jeton(T0);
        var token = jetons.creer(T0.plusSeconds(600));

        assertThat(jetons.verifier(token)).isTrue();
        assertThat(jeton(T0.plusSeconds(599)).verifier(token)).isTrue();
    }

    @Test
    void unJetonExpireEstRefuse() {
        var token = jeton(T0).creer(T0.plusSeconds(600));

        assertThat(jeton(T0.plusSeconds(600)).verifier(token)).isFalse();
        assertThat(jeton(T0.plusSeconds(601)).verifier(token)).isFalse();
    }

    @Test
    void ladureParDefautEstDixMinutes() {
        var jetons = jeton(T0);

        assertThat(jetons.expirationDepuisMaintenant()).isEqualTo(T0.plusSeconds(600));
    }

    @Test
    void laChargeFalsifieeEstRefusee() throws Exception {
        var jetons = jeton(T0);
        var token = jetons.creer(T0.plusSeconds(600));
        var parties = token.split("\\.");
        var chargeLongue = Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(
                        ("accroche|" + T0.plusSeconds(999_999).getEpochSecond()).getBytes(StandardCharsets.UTF_8));

        assertThat(jetons.verifier(chargeLongue + "." + parties[1])).isFalse(); // charge rallongée, ancienne signature
    }

    @Test
    void laSignatureFalsifieeEstRefusee() {
        var jetons = jeton(T0);
        var token = jetons.creer(T0.plusSeconds(600));
        var derniere = token.charAt(token.length() - 1);

        assertThat(jetons.verifier(token.substring(0, token.length() - 1) + (derniere == 'A' ? 'B' : 'A')))
                .isFalse();
        assertThat(jetons.verifier(token.split("\\.")[0] + ".")).isFalse();
    }

    @Test
    void unJetonSigneAvecUneAutreCleEstRefuse() throws Exception {
        var autre = signer(
                "une-autre-cle-aussi-longue-que-la-bonne-ok",
                "accroche|" + T0.plusSeconds(600).getEpochSecond());

        assertThat(jeton(T0).verifier(autre)).isFalse();
    }

    @Test
    void uneFinaliteInconnueEstRefuseeMemeBienSignee() throws Exception {
        var autreFinalite = signer(SECRET, "constat|" + T0.plusSeconds(600).getEpochSecond());

        assertThat(jeton(T0).verifier(autreFinalite)).isFalse();
        assertThat(jeton(T0).verifier(signer(SECRET, "accroche|pas-un-nombre"))).isFalse();
        assertThat(jeton(T0).verifier(signer(SECRET, "accroche"))).isFalse();
    }

    @Test
    void desValeursAbsurdesNeLevantJamaisDException() {
        var jetons = jeton(T0);

        assertThat(jetons.verifier(null)).isFalse();
        assertThat(jetons.verifier("")).isFalse();
        assertThat(jetons.verifier(".")).isFalse();
        assertThat(jetons.verifier("a.b.c")).isFalse();
        assertThat(jetons.verifier("!!!.???")).isFalse();
        assertThat(jetons.verifier("x".repeat(2000))).isFalse(); // trop long : refusé sans calcul
    }

    @Test
    void laCleVideEstInterditeEnProduction() {
        var production = new MockEnvironment().withProperty("spring.profiles.active", "prod");
        production.setActiveProfiles("prod");

        assertThatThrownBy(() -> jeton("", T0, production))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("CJD_APERCU_SECRET")
                .hasMessageNotContaining(SECRET);
        assertThatThrownBy(() -> jeton(null, T0, production)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void sansCleHorsProductionUneCleAleatoireEstGeneree() {
        var jetons = jeton("   ", T0, new MockEnvironment());

        var token = jetons.creer(T0.plusSeconds(600));
        assertThat(jetons.verifier(token)).isTrue();
        // une autre instance a une autre clé : le jeton ne lui est pas valable
        assertThat(jeton("   ", T0, new MockEnvironment()).verifier(token)).isFalse();
    }

    @Test
    void uneCleTropCourteEstRefusee() {
        assertThatThrownBy(() -> jeton("trop-courte", T0, new MockEnvironment()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("32 octets");
    }
}
