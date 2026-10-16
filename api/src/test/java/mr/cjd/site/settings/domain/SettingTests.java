package mr.cjd.site.settings.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class SettingTests {

    private static Setting setting(SettingKey key, String value) {
        var p = new Setting();
        ReflectionTestUtils.setField(p, "key", key.key());
        ReflectionTestUtils.setField(p, "value", value);
        return p;
    }

    @Test
    void emptyRequiredFieldOrPlaceholderIsToComplete() {
        for (var value : new String[] {null, "", "   ", "[À CONFIRMER]", " [NUMÉRO BANKILY] "}) {
            assertThat(setting(SettingKey.DONATION_BANKILY, value).toComplete())
                    .as("valeur : " + value)
                    .isTrue();
        }
    }

    @Test
    void filledFieldIsNotToComplete() {
        assertThat(setting(SettingKey.DONATION_BANKILY, "22334455").toComplete())
                .isFalse();
        assertThat(setting(SettingKey.HEADQUARTERS_FR, "Dafort [quartier]").toComplete())
                .isFalse();
    }

    @Test
    void optionalFieldIsNeverToComplete() {
        assertThat(setting(SettingKey.YOUTUBE, null).toComplete()).isFalse();
        assertThat(setting(SettingKey.SECONDARY_PHONE, "[À CONFIRMER]").toComplete())
                .isFalse();
    }

    @Test
    void defineChangesAuthorOnlyIfValueChanges() {
        var p = setting(SettingKey.MAIN_PHONE, "22334455");
        var actor = UUID.randomUUID();

        assertThat(p.define("22334455", actor, Instant.EPOCH)).isFalse();
        assertThat(p.getUpdatedBy()).isNull();

        assertThat(p.define("33445566", actor, Instant.EPOCH)).isTrue();
        assertThat(p.getUpdatedBy()).isEqualTo(actor);
        assertThat(p.getUpdatedAt()).isEqualTo(Instant.EPOCH);
    }
}
