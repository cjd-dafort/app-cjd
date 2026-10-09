package mr.cjd.site.medias.infra;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;
import mr.cjd.site.commun.ErreurApi;
import org.junit.jupiter.api.Test;

class LimiteEnvoisTests {

    /** Horloge réglable à la main. */
    private static final class HorlogeManuelle extends Clock {
        private Instant maintenant = Instant.parse("2026-10-09T10:00:00Z");

        void avancer(Duration duree) {
            maintenant = maintenant.plus(duree);
        }

        @Override
        public ZoneOffset getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(java.time.ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return maintenant;
        }
    }

    @Test
    void ilYADixEnvoisParMinuteEtParUtilisateurPuisUn429() {
        var horloge = new HorlogeManuelle();
        var limite = new LimiteEnvois(horloge, 20);
        var marie = UUID.randomUUID();
        var omar = UUID.randomUUID();

        for (int i = 0; i < 20; i++) {
            limite.reserver(marie);
        }
        assertThatThrownBy(() -> limite.reserver(marie)).isInstanceOfSatisfying(ErreurApi.class, e -> {
            assertThat(e.statut().value()).isEqualTo(429);
            assertThat(e.reessayerDansSecondes()).isPositive();
        });
        // Un autre utilisateur n'est pas concerné.
        assertThatCode(() -> limite.reserver(omar)).doesNotThrowAnyException();
    }

    @Test
    void laLimiteSeRenouvelleAuBoutDUneMinute() {
        var horloge = new HorlogeManuelle();
        var limite = new LimiteEnvois(horloge, 2);
        var marie = UUID.randomUUID();
        limite.reserver(marie);
        limite.reserver(marie);
        assertThatThrownBy(() -> limite.reserver(marie)).isInstanceOf(ErreurApi.class);

        horloge.avancer(Duration.ofSeconds(61));

        assertThatCode(() -> limite.reserver(marie)).doesNotThrowAnyException();
    }
}
