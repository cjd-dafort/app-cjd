package mr.cjd.site.parametres;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.commun.Langue;
import mr.cjd.site.parametres.api.ParametresApi;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** US3 : l'adresse qui reçoit la copie des messages (l'envoi lui-même relève de la SPEC 009). */
class DestinataireMessagesTests extends ParametresIntegrationTest {

    @Autowired
    private ParametresApi parametres;

    @Test
    void lAdresseDestinataireModifieeEstRenvoyeeParParametresApi() {
        var admin = admin();
        assertThat(parametres.destinataireMessages()).isEmpty();

        assertStatut(enregistrer(admin, "email_destinataire_messages", "Premiere@Exemple.test"), HttpStatus.OK);
        assertThat(parametres.destinataireMessages()).contains("premiere@exemple.test");

        assertStatut(enregistrer(admin, "email_destinataire_messages", "seconde@exemple.test"), HttpStatus.OK);
        assertThat(parametres.destinataireMessages()).contains("seconde@exemple.test");

        assertStatut(enregistrer(admin, "email_destinataire_messages", ""), HttpStatus.OK);
        assertThat(parametres.destinataireMessages()).isEmpty();
    }

    @Test
    void uneAdresseDestinataireInvalideEstRefusee() {
        var reponse = enregistrer(admin(), "email_destinataire_messages", "pas-une-adresse");

        assertStatut(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(reponse.corps())
                .contains("\"champ\":\"email_destinataire_messages\"")
                .contains("Adresse e-mail invalide");
        assertThat(parametres.destinataireMessages()).isEmpty();
    }

    @Test
    void unRepereEnregistreCommeAdresseNEstPasUnDestinataire() {
        // Une valeur du type « [À CONFIRMER] » n'est pas une adresse valide : refusée dès la saisie.
        assertStatut(
                enregistrer(admin(), "email_destinataire_messages", "[À CONFIRMER]"), HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(parametres.destinataireMessages()).isEmpty();
    }

    @Test
    void lAdresseDestinataireNApparaitJamaisDansLApiPublique() {
        assertStatut(enregistrer(admin(), "email_destinataire_messages", "secrete@exemple.test"), HttpStatus.OK);

        for (var langue : new String[] {"fr", "ar"}) {
            var corps = publics(langue).corps();
            assertThat(corps)
                    .doesNotContain("secrete@exemple.test")
                    .doesNotContain("email_destinataire")
                    .doesNotContain("[E-MAIL DES MESSAGES]");
        }
        // Et ParametresApi.publics, utilisé par le site, ne la contient pas non plus.
        assertThat(parametres.publics(Langue.FR).parametres()).doesNotContainKey("email_destinataire_messages");
    }
}
