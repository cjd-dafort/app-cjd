package mr.cjd.site.cards;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SPEC 021, T041 : message WhatsApp prérempli (FR-015), FR par défaut ou AR, lien de vérification, numéro. */
class CardShareMessageTests extends CardsIntegrationTest {

    @Test
    void frenchByDefaultWithVerificationLinkAndWhatsappNumber() {
        var admin = openSession("ADMIN").browser();
        var member = eligibleMember(admin, "Partage Français");
        var card = generated(admin, member);
        var phone = json(admin.get(MEMBERS + "/" + member)).get("phone").asString();
        var message =
                json(expected(admin.get(CARDS + "/" + card.get("id").asString() + "/share-message"), HttpStatus.OK));
        var url = message.get("verificationUrl").asString();
        assertThat(url).endsWith("/v/" + card.get("verificationCode").asString().replace("-", ""));
        assertThat(message.get("text").asString())
                .startsWith("Bonjour Partage Français")
                .contains(url)
                .doesNotContain("MRU", "cotisation");
        assertThat(message.get("phone").asString()).isEqualTo("222" + phone.replaceAll("[^0-9]", ""));
    }

    @Test
    void arabicOnRequest() {
        var admin = openSession("ADMIN").browser();
        var card = generated(admin, eligibleMember(admin, "Partage Arabe"));
        var message = json(expected(
                admin.get(CARDS + "/" + card.get("id").asString() + "/share-message?language=ar"), HttpStatus.OK));
        assertThat(message.get("text").asString())
                .startsWith("مرحبا Partage Arabe")
                .contains(message.get("verificationUrl").asString());
    }

    @Test
    void revokedCardCannotBeSent() {
        var admin = openSession("ADMIN").browser();
        var card = generated(admin, eligibleMember(admin, "Partage Révoqué"));
        var id = card.get("id").asString();
        expected(admin.post(CARDS + "/" + id + "/revoke", "{\"reason\":\"LOST\"}"), HttpStatus.OK);
        assertThat(admin.get(CARDS + "/" + id + "/share-message").status()).isEqualTo(409);
    }
}
