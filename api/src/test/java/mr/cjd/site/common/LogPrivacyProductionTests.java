package mr.cjd.site.common;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.test.context.ActiveProfiles;

/**
 * SPEC 012, FR-023 et SC-006 : les parcours de {@link LogPrivacyTests} rejoués sous le profil {@code prod}, au format
 * JSON (ECS) réellement envoyé à journald en production.
 */
@ActiveProfiles("prod")
class LogPrivacyProductionTests extends LogPrivacyTests {

    @Test
    @DisplayName("profil prod : journaux au format JSON ECS")
    void productionLogsAreEcsJson(CapturedOutput output) {
        assertThat(browser().get("/api/auth/me").status()).isEqualTo(401);
        assertThat(output.getAll()).contains("\"ecs\":{\"version\"");
    }
}
