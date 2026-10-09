package mr.cjd.site.settings;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import mr.cjd.site.auth.AuthIntegrationTest;
import mr.cjd.site.settings.domain.SettingKey;
import org.junit.jupiter.api.Test;

/** Le catalogue du code et les lignes de la table décrivent exactement les mêmes paramètres (R-02). */
class CatalogTests extends AuthIntegrationTest {

    @Test
    void codeCatalogMatchesTable() {
        List<Map<String, Object>> rows = jdbc.queryForList(
                "select key, group_name, type, required, sensitive, placeholder from setting order by key");

        assertThat(rows).hasSize(SettingKey.values().length);
        for (var line : rows) {
            var key = SettingKey.since((String) line.get("key")).orElseThrow();
            assertThat(line.get("group_name"))
                    .as(key.key())
                    .isEqualTo(key.group().name());
            assertThat(line.get("type")).as(key.key()).isEqualTo(key.type().name());
            assertThat(line.get("required")).as(key.key()).isEqualTo(key.required());
            assertThat(line.get("sensitive")).as(key.key()).isEqualTo(key.sensitive());
            assertThat(line.get("placeholder")).as(key.key()).isEqualTo(key.placeholder());
        }
    }

    @Test
    void optionalFieldsHaveNoPlaceholder() {
        for (var key : SettingKey.values()) {
            assertThat(key.placeholder().isEmpty()).as(key.key()).isEqualTo(!key.required());
        }
    }

    @Test
    void publicKeysOfBilingualSettingsAreResolved() {
        assertThat(SettingKey.HEADQUARTERS_FR.publicKey()).isEqualTo("headquarters");
        assertThat(SettingKey.HEADQUARTERS_AR.publicKey()).isEqualTo("headquarters");
        assertThat(SettingKey.NAME_FR.publicKey()).isEqualTo("name");
        assertThat(SettingKey.DONATION_BANKILY.publicKey()).isEqualTo("donation_bankily");
        assertThat(SettingKey.MESSAGES_RECIPIENT_EMAIL.exposed()).isFalse();
    }
}
