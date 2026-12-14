package mr.cjd.site.content.infra;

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

class PreviewTokenTests {

    private static final String SECRET = "0123456789abcdef0123456789abcdef-secret-de-test";
    private static final Instant T0 = Instant.parse("2026-10-09T10:00:00Z");

    private static PreviewToken token(String secret, Instant now, MockEnvironment env) {
        return new PreviewToken(secret, Duration.ofMinutes(10), Clock.fixed(now, ZoneOffset.UTC), env);
    }

    private static PreviewToken token(Instant now) {
        return token(SECRET, now, new MockEnvironment());
    }

    private static String sign(String secret, String payload) throws Exception {
        var mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        var bytes = payload.getBytes(StandardCharsets.UTF_8);
        var b64 = Base64.getUrlEncoder().withoutPadding();
        return b64.encodeToString(bytes) + "." + b64.encodeToString(mac.doFinal(bytes));
    }

    @Test
    void createdTokenIsValidUntilExpiry() {
        var tokens = token(T0);
        var token = tokens.create(PreviewToken.HERO, T0.plusSeconds(600));

        assertThat(tokens.verify(token, PreviewToken.HERO)).isTrue();
        assertThat(token(T0.plusSeconds(599)).verify(token, PreviewToken.HERO)).isTrue();
    }

    @Test
    void expiredTokenIsRejected() {
        var token = token(T0).create(PreviewToken.HERO, T0.plusSeconds(600));

        assertThat(token(T0.plusSeconds(600)).verify(token, PreviewToken.HERO)).isFalse();
        assertThat(token(T0.plusSeconds(601)).verify(token, PreviewToken.HERO)).isFalse();
    }

    @Test
    void defaultDurationIsTenMinutes() {
        var tokens = token(T0);

        assertThat(tokens.expirationFromNow()).isEqualTo(T0.plusSeconds(600));
    }

    @Test
    void forgedPayloadIsRejected() throws Exception {
        var tokens = token(T0);
        var token = tokens.create(PreviewToken.HERO, T0.plusSeconds(600));
        var parts = token.split("\\.");
        var longPayload = Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(("hero|" + T0.plusSeconds(999_999).getEpochSecond()).getBytes(StandardCharsets.UTF_8));

        assertThat(tokens.verify(longPayload + "." + parts[1], PreviewToken.HERO))
                .isFalse(); // charge rallongée, ancienne signature
    }

    @Test
    void forgedSignatureIsRejected() {
        var tokens = token(T0);
        var token = tokens.create(PreviewToken.HERO, T0.plusSeconds(600));

        assertThat(tokens.verify(forge(token), PreviewToken.HERO)).isFalse();
        assertThat(tokens.verify(token.split("\\.")[0] + ".", PreviewToken.HERO))
                .isFalse();
    }

    @Test
    void tokenSignedWithAnotherKeyIsRejected() throws Exception {
        var other = sign(
                "une-autre-cle-aussi-longue-que-la-bonne-ok",
                "hero|" + T0.plusSeconds(600).getEpochSecond());

        assertThat(token(T0).verify(other, PreviewToken.HERO)).isFalse();
    }

    @Test
    void unknownPurposeIsRejectedEvenIfProperlySigned() throws Exception {
        var otherPurpose = sign(SECRET, "constat|" + T0.plusSeconds(600).getEpochSecond());

        assertThat(token(T0).verify(otherPurpose, PreviewToken.HERO)).isFalse();
        assertThat(token(T0).verify(sign(SECRET, "accroche|pas-un-nombre"), PreviewToken.HERO))
                .isFalse();
        assertThat(token(T0).verify(sign(SECRET, "hero"), PreviewToken.HERO)).isFalse();
    }

    @Test
    void tokenOpensOnlyItsOwnPurpose() {
        var tokens = token(T0);
        var findings = tokens.create(PreviewToken.FINDINGS, T0.plusSeconds(600));
        var hero = tokens.create(PreviewToken.HERO, T0.plusSeconds(600));

        // SPEC 005 R-04 : l'aperçu du constat n'ouvre pas le brouillon de l'accroche, et réciproquement
        assertThat(tokens.verify(findings, PreviewToken.FINDINGS)).isTrue();
        assertThat(tokens.verify(findings, PreviewToken.HERO)).isFalse();
        assertThat(tokens.verify(hero, PreviewToken.FINDINGS)).isFalse();
    }

    @Test
    void absurdValuesNeverThrow() {
        var tokens = token(T0);

        assertThat(tokens.verify(null, PreviewToken.HERO)).isFalse();
        assertThat(tokens.verify("", PreviewToken.HERO)).isFalse();
        assertThat(tokens.verify(".", PreviewToken.HERO)).isFalse();
        assertThat(tokens.verify("a.b.c", PreviewToken.HERO)).isFalse();
        assertThat(tokens.verify("!!!.???", PreviewToken.HERO)).isFalse();
        assertThat(tokens.verify("x".repeat(2000), PreviewToken.HERO)).isFalse(); // trop long : refusé sans calcul
    }

    @Test
    void emptyKeyIsForbiddenInProduction() {
        var production = new MockEnvironment().withProperty("spring.profiles.active", "prod");
        production.setActiveProfiles("prod");

        assertThatThrownBy(() -> token("", T0, production))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("CJD_PREVIEW_SECRET")
                .hasMessageNotContaining(SECRET);
        assertThatThrownBy(() -> token(null, T0, production)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void emptyKeyIsForbiddenInStaging() { // SPEC 024 : la recette est déployée sans relecture, même exigence qu'en
        // production
        var staging = new MockEnvironment();
        staging.setActiveProfiles("staging");

        assertThatThrownBy(() -> token("", T0, staging))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("CJD_PREVIEW_SECRET");
    }

    @Test
    void withoutKeyOutsideProductionRandomKeyIsGenerated() {
        var tokens = token("   ", T0, new MockEnvironment());

        var token = tokens.create(PreviewToken.HERO, T0.plusSeconds(600));
        assertThat(tokens.verify(token, PreviewToken.HERO)).isTrue();
        // une autre instance a une autre clé : le jeton ne lui est pas valable
        assertThat(token("   ", T0, new MockEnvironment()).verify(token, PreviewToken.HERO))
                .isFalse();
    }

    @Test
    void tooShortKeyIsRejected() {
        assertThatThrownBy(() -> token("trop-courte", T0, new MockEnvironment()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("32 octets");
    }

    /**
     * Modifie un caractère au milieu de la signature. Pas le dernier : en base64url sans remplissage, ses bits de poids
     * faible sont ignorés au décodage, et « A » → « B » pourrait donner la même signature (test instable).
     */
    private static String forge(String token) {
        var position = token.length() - 5;
        var replaced = token.charAt(position) == 'A' ? 'B' : 'A';
        return token.substring(0, position) + replaced + token.substring(position + 1);
    }

    @Test
    void actionTokenOpensOnlyThatAction() throws Exception {
        var tokens = token(T0);
        var id = java.util.UUID.randomUUID();
        var token = tokens.create(PreviewToken.forAction(id), T0.plusSeconds(600));

        assertThat(tokens.purposeOf(token)).contains("action:" + id);
        assertThat(tokens.verify(token, PreviewToken.forAction(java.util.UUID.randomUUID())))
                .isFalse();
        assertThat(tokens.verify(token, PreviewToken.HERO)).isFalse();
        assertThat(token(T0.plusSeconds(601)).purposeOf(token)).isEmpty();
        assertThat(tokens.purposeOf(sign("un-autre-secret-de-32-octets-au-moins!!", "action:x|9999999999")))
                .isEmpty();
        assertThat(tokens.purposeOf(null)).isEmpty();
    }
}
