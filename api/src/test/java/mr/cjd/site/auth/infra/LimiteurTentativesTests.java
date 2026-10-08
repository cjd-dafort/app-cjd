package mr.cjd.site.auth.infra;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import mr.cjd.site.commun.ErreurApi;
import org.junit.jupiter.api.Test;

class LimiteurTentativesTests {

    /** Horloge réglable : fait avancer le temps sans attendre. */
    static class HorlogeReglable extends Clock {
        private Instant maintenant = Instant.parse("2026-10-08T10:00:00Z");

        void avancer(Duration duree) {
            maintenant = maintenant.plus(duree);
        }

        @Override
        public ZoneId getZone() {
            return ZoneId.of("UTC");
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return maintenant;
        }
    }

    private final HorlogeReglable horloge = new HorlogeReglable();
    private final LimiteurTentatives limiteur = new LimiteurTentatives(horloge, 5, 3, Duration.ofMinutes(15));

    @Test
    void cinqEchecsParAdresseBloquentLaConnexionPuisLeBlocageSeLeve() {
        for (int i = 0; i < 5; i++) {
            limiteur.verifierConnexionPossible("a@exemple.test", "10.0.0." + i);
            limiteur.enregistrerEchec("a@exemple.test", "10.0.0." + i);
        }
        assertThatThrownBy(() -> limiteur.verifierConnexionPossible("a@exemple.test", "10.0.0.99"))
                .isInstanceOfSatisfying(ErreurApi.class, e -> {
                    assertThat(e.statut().value()).isEqualTo(429);
                    assertThat(e.reessayerDansSecondes()).isBetween(1L, 900L);
                });

        horloge.avancer(Duration.ofMinutes(15));
        assertThatCode(() -> limiteur.verifierConnexionPossible("a@exemple.test", "10.0.0.99"))
                .doesNotThrowAnyException();
    }

    @Test
    void cinqEchecsParIpBloquentAussiUneAutreAdresse() {
        for (int i = 0; i < 5; i++) {
            limiteur.enregistrerEchec("x" + i + "@exemple.test", "10.1.1.1");
        }
        assertThatThrownBy(() -> limiteur.verifierConnexionPossible("neuve@exemple.test", "10.1.1.1"))
                .isInstanceOf(ErreurApi.class);
        assertThatCode(() -> limiteur.verifierConnexionPossible("neuve@exemple.test", "10.2.2.2"))
                .doesNotThrowAnyException();
    }

    @Test
    void troisDemandesDeLienParAdresseEnQuinzeMinutes() {
        for (int i = 0; i < 3; i++) {
            limiteur.consommerDemandeLien("a@exemple.test");
        }
        assertThatThrownBy(() -> limiteur.consommerDemandeLien("a@exemple.test"))
                .isInstanceOf(ErreurApi.class);
        assertThatCode(() -> limiteur.consommerDemandeLien("b@exemple.test")).doesNotThrowAnyException();

        horloge.avancer(Duration.ofMinutes(15));
        assertThatCode(() -> limiteur.consommerDemandeLien("a@exemple.test")).doesNotThrowAnyException();
    }
}
