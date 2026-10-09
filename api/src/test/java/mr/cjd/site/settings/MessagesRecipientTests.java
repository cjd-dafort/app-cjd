package mr.cjd.site.settings;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.common.Language;
import mr.cjd.site.settings.api.SettingsApi;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** US3 : l'adresse qui reçoit la copie des messages (l'envoi lui-même relève de la SPEC 009). */
class MessagesRecipientTests extends SettingsIntegrationTest {

    @Autowired
    private SettingsApi settings;

    @Test
    void updatedRecipientAddressIsReturnedBySettingsApi() {
        var admin = admin();
        assertThat(settings.messagesRecipient()).isEmpty();

        assertStatus(save(admin, "messages_recipient_email", "Premiere@Exemple.test"), HttpStatus.OK);
        assertThat(settings.messagesRecipient()).contains("premiere@exemple.test");

        assertStatus(save(admin, "messages_recipient_email", "seconde@exemple.test"), HttpStatus.OK);
        assertThat(settings.messagesRecipient()).contains("seconde@exemple.test");

        assertStatus(save(admin, "messages_recipient_email", ""), HttpStatus.OK);
        assertThat(settings.messagesRecipient()).isEmpty();
    }

    @Test
    void invalidRecipientAddressIsRejected() {
        var response = save(admin(), "messages_recipient_email", "pas-une-adresse");

        assertStatus(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(response.body())
                .contains("\"field\":\"messages_recipient_email\"")
                .contains("Adresse e-mail invalide");
        assertThat(settings.messagesRecipient()).isEmpty();
    }

    @Test
    void placeholderSavedAsAddressIsNotARecipient() {
        // Une valeur du type « [À CONFIRMER] » n'est pas une adresse valide : refusée dès la saisie.
        assertStatus(save(admin(), "messages_recipient_email", "[À CONFIRMER]"), HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(settings.messagesRecipient()).isEmpty();
    }

    @Test
    void recipientAddressNeverAppearsInPublicApi() {
        assertStatus(save(admin(), "messages_recipient_email", "secrete@exemple.test"), HttpStatus.OK);

        for (var language : new String[] {"fr", "ar"}) {
            var body = publicItem(language).body();
            assertThat(body)
                    .doesNotContain("secrete@exemple.test")
                    .doesNotContain("email_recipient")
                    .doesNotContain("[E-MAIL DES MESSAGES]");
        }
        // Et ParametresApi.publics, utilisé par le site, ne la contient pas non plus.
        assertThat(settings.publicItem(Language.FR).settings()).doesNotContainKey("messages_recipient_email");
    }
}
