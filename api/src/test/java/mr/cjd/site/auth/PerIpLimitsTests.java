package mr.cjd.site.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Plafonds par IP sur les demandes et les ouvertures de lien (revue de sécurité, I3). */
class PerIpLimitsTests extends AuthIntegrationTest {

    @Test
    void linkRequestsAreLimitedPerIpEvenWithDifferentAddresses() {
        var attacker = browser().fromIp("203.0.113.50");
        for (int i = 0; i < 20; i++) {
            assertThat(attacker.post("/api/auth/link", json("email", address())).status())
                    .isEqualTo(202);
        }

        var refusal = attacker.post("/api/auth/link", json("email", address()));
        assertThat(refusal.status()).isEqualTo(429);
        assertThat(refusal.header("Retry-After")).isNotNull();
        // Un autre visiteur n'est pas touché.
        assertThat(browser()
                        .fromIp("203.0.113.51")
                        .post("/api/auth/link", json("email", address()))
                        .status())
                .isEqualTo(202);
    }

    @Test
    void linkOpeningIsLimitedPerIp() {
        var visitor = browser().fromIp("203.0.113.60");
        for (int i = 0; i < 30; i++) {
            assertThat(visitor.post("/api/auth/link/" + "Z".repeat(43), "{}").status())
                    .isEqualTo(410);
        }
        assertThat(visitor.post("/api/auth/link/" + "Z".repeat(43), "{}").status())
                .isEqualTo(429);
        assertThat(browser()
                        .fromIp("203.0.113.61")
                        .post("/api/auth/link/" + "Z".repeat(43), "{}")
                        .status())
                .isEqualTo(410);
    }
}
