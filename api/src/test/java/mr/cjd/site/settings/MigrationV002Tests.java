package mr.cjd.site.settings;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

/** La migration s'applique sur base vide et ne contient aucune valeur. */
class MigrationV002Tests extends AuthIntegrationTest {

    @Test
    void migrationInserts17CatalogSettingsWithoutValue() {
        assertThat(jdbc.queryForObject("select count(*) from setting", Integer.class))
                .isEqualTo(17);
        assertThat(jdbc.queryForObject("select count(*) from setting where required", Integer.class))
                .isEqualTo(15);
        assertThat(jdbc.queryForList("select key from setting where sensitive order by key", String.class))
                .containsExactly("email_public", "logo", "messages_recipient_email");
        assertThat(jdbc.queryForObject("select count(*) from setting where value is not null", Integer.class))
                .isZero();
    }

    @Test
    void whitespaceOnlyValueIsRejected() {
        assertThatThrownBy(() -> jdbc.update("update setting set value = '   ' where key = 'donation_bankily'"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void unknownGroupOrTypeIsRejected() {
        assertThatThrownBy(() -> jdbc.update("update setting set group_name = 'OTHER' where key = 'donation_bankily'"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update("update setting set type = 'OTHER' where key = 'donation_bankily'"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
