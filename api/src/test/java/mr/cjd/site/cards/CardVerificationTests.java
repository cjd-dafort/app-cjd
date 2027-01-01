package mr.cjd.site.cards;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.atomic.AtomicInteger;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.cards.infra.VerificationLimiter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** SPEC 021, T030 et T031 : vérification publique (US3-1 à US3-4), compteur, photo, limite par IP. */
class CardVerificationTests extends CardsIntegrationTest {

    static final String PUBLIC = "/api/public/cards/";
    private static final AtomicInteger IP = new AtomicInteger(1);

    @Autowired
    VerificationLimiter limiter;

    @BeforeEach
    void freshLimiter() {
        limiter.reset();
    }

    TestHttpClient visitor() {
        return browser().fromIp("192.0.2." + IP.getAndIncrement());
    }

    String code(JsonNode card) {
        return card.get("verificationCode").asString().replace("-", "");
    }

    @Test
    void validCardShowsWhatItPrintsAndNothingElse() {
        var admin = openSession("ADMIN").browser();
        var member = eligibleMember(admin, "Vérifiée Valide");
        var card = generated(admin, member);
        var reply = visitor().get(PUBLIC + code(card));
        assertThat(reply.status()).isEqualTo(200);
        assertThat(reply.header("Cache-Control")).contains("no-store");
        assertThat(reply.header("X-Robots-Tag")).isEqualTo("noindex");
        var body = json(reply);
        assertThat(body.get("status").asString()).isEqualTo("VALID");
        var shown = body.get("card");
        assertThat(shown.get("printedName").asString()).isEqualTo("Vérifiée Valide");
        assertThat(shown.get("memberNumber").asString())
                .isEqualTo(card.get("memberNumber").asString());
        assertThat(shown.get("validUntil").asString()).isEqualTo((currentYear() + 1) + "-08-31");
        assertThat(shown.get("hasPhoto").asBoolean()).isFalse();
        // Jamais de contact, de montant ni d'identifiant interne.
        assertThat(reply.body())
                .doesNotContain(
                        "phone",
                        "email",
                        "amount",
                        member.toString(),
                        card.get("id").asString());
        assertThat(jdbc.queryForObject(
                        "select verification_count from membership_card where id = ?::uuid",
                        Integer.class,
                        card.get("id").asString()))
                .isEqualTo(1);
    }

    @Test
    void codeIsNormalized() {
        var admin = openSession("ADMIN").browser();
        var card = generated(admin, eligibleMember(admin, "Vérifiée Saisie"));
        var display = card.get("verificationCode").asString();
        var typed = display.toLowerCase().replace("0", "o").replace("1", "l");
        assertThat(json(visitor().get(PUBLIC + typed)).get("status").asString()).isEqualTo("VALID");
    }

    @Test
    void revokedReplacedAndExpiredCardsShowOnlyTheirStatus() {
        var admin = openSession("ADMIN").browser();
        var revoked = generated(admin, eligibleMember(admin, "Vérifiée Révoquée"));
        expected(
                admin.post(CARDS + "/" + revoked.get("id").asString() + "/revoke", "{\"reason\":\"LOST\"}"),
                HttpStatus.OK);
        var body = json(visitor().get(PUBLIC + code(revoked)));
        assertThat(body.get("status").asString()).isEqualTo("REVOKED");
        assertThat(body.get("card").isNull()).isTrue();

        var replaced = generated(admin, eligibleMember(admin, "Vérifiée Remplacée"));
        expected(admin.post(CARDS + "/" + replaced.get("id").asString() + "/reissue", "{}"), HttpStatus.CREATED);
        assertThat(json(visitor().get(PUBLIC + code(replaced))).get("status").asString())
                .isEqualTo("REPLACED");

        var expired = generated(admin, eligibleMember(admin, "Vérifiée Expirée"));
        jdbc.update(
                "update membership_card set valid_until = now() - interval '1 day' where id = ?::uuid",
                expired.get("id").asString());
        body = json(visitor().get(PUBLIC + code(expired)));
        assertThat(body.get("status").asString()).isEqualTo("EXPIRED");
        assertThat(body.get("card").isNull()).isTrue();
    }

    @Test
    void unknownAndMalformedCodesGetTheSameAnswer() {
        var unknown = visitor().get(PUBLIC + "ZZZZ-ZZZZ-ZZZZ");
        var malformed = visitor().get(PUBLIC + "abc");
        assertThat(unknown.status()).isEqualTo(200);
        assertThat(malformed.status()).isEqualTo(200);
        assertThat(unknown.body()).isEqualTo(malformed.body());
        assertThat(json(unknown).get("status").asString()).isEqualTo("NOT_FOUND");
    }

    @Test
    void photoIsServedOnlyForAValidCard() {
        var admin = openSession("ADMIN").browser();
        var member = eligibleMember(admin, "Vérifiée Photo");
        expected(
                admin.putFile(
                        MEMBERS + "/" + member + "/photo?x=0&y=0&w=240&h=300",
                        "file",
                        "p.jpg",
                        "image/jpeg",
                        portrait()),
                HttpStatus.OK);
        var card = generated(admin, member);
        var photo = visitor().getBytes(PUBLIC + code(card) + "/photo");
        assertThat(photo.status()).isEqualTo(200);
        assertThat(photo.header("Cache-Control")).contains("no-store");
        assertThat(json(visitor().get(PUBLIC + code(card)))
                        .get("card")
                        .get("hasPhoto")
                        .asBoolean())
                .isTrue();
        expected(
                admin.post(CARDS + "/" + card.get("id").asString() + "/revoke", "{\"reason\":\"ERROR\"}"),
                HttpStatus.OK);
        assertThat(visitor().getBytes(PUBLIC + code(card) + "/photo").status()).isEqualTo(404);
    }

    @Test
    void twentyFirstVerificationInAMinuteIsRefused() {
        var visitor = visitor();
        for (int i = 0; i < 20; i++) {
            assertThat(visitor.get(PUBLIC + "ZZZZZZZZZZZZ").status()).isEqualTo(200);
        }
        var refused = visitor.get(PUBLIC + "ZZZZZZZZZZZZ");
        assertThat(refused.status()).isEqualTo(429);
        assertThat(refused.header("Retry-After")).isEqualTo("60");
        assertThat(json(refused).get("detail").asString()).isEqualTo("Réessayez dans une minute.");
        // Une autre adresse n'est pas gênée.
        assertThat(visitor().get(PUBLIC + "ZZZZZZZZZZZZ").status()).isEqualTo(200);
    }
}
