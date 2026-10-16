package mr.cjd.site.common;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;

class ApiExceptionHandlerTests extends AuthIntegrationTest {

    @Test
    void invalidAddressGivesRfc9457ErrorWithFaultyField() {
        var response = browser().post("/api/auth/link", json("email", "pas-une-adresse"));
        assertThat(response.status()).isEqualTo(400);
        assertThat(response.header("Content-Type")).contains("application/problem+json");
        assertThat(response.body()).contains("\"errors\"").contains("\"field\":\"email\"");
        assertThat(response.body()).contains("Adresse e-mail invalide");
    }

    @Test
    void tooManyRequestsErrorCarriesRetryDelay() {
        var browser = browser();
        var email = address();
        for (int i = 0; i < 3; i++) {
            assertThat(browser.post("/api/auth/link", json("email", email)).status())
                    .isEqualTo(202);
        }
        var refusal = browser.post("/api/auth/link", json("email", email));
        assertThat(refusal.status()).isEqualTo(429);
        assertThat(refusal.header("Retry-After")).isNotNull();
        assertThat(refusal.header("Content-Type")).contains("application/problem+json");
    }
}
