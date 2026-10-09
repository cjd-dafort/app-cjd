package mr.cjd.site.parametres;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

/** La migration s'applique sur base vide et ne contient aucune valeur. */
class MigrationV002Tests extends AuthIntegrationTest {

    @Test
    void laMigrationInsereLes17ParametresDuCatalogueSansValeur() {
        assertThat(jdbc.queryForObject("select count(*) from parametre", Integer.class))
                .isEqualTo(17);
        assertThat(jdbc.queryForObject("select count(*) from parametre where obligatoire", Integer.class))
                .isEqualTo(15);
        assertThat(jdbc.queryForList("select cle from parametre where sensible order by cle", String.class))
                .containsExactly("email_destinataire_messages", "email_public", "logo");
        assertThat(jdbc.queryForObject("select count(*) from parametre where valeur is not null", Integer.class))
                .isZero();
    }

    @Test
    void uneValeurFaiteDEspacesEstRefusee() {
        assertThatThrownBy(() -> jdbc.update("update parametre set valeur = '   ' where cle = 'don_bankily'"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void unGroupeOuUnTypeInconnuEstRefuse() {
        assertThatThrownBy(() -> jdbc.update("update parametre set groupe = 'AUTRE' where cle = 'don_bankily'"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update("update parametre set type = 'AUTRE' where cle = 'don_bankily'"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
