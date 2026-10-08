package mr.cjd.site.auth.infra;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;
import mr.cjd.site.commun.ErreurApi;
import org.junit.jupiter.api.Test;

class LimiteurTentativesTests {

    /** Horloge réglable : fait avancer le temps sans attendre. */
    static class HorlogeReglable extends Clock {
        private volatile Instant maintenant = Instant.parse("2026-10-08T10:00:00Z");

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
    private final LimiteurTentatives limiteur = nouveau(10_000);

    private LimiteurTentatives nouveau(int plafondEntrees) {
        return new LimiteurTentatives(horloge, 5, 3, Duration.ofMinutes(15), 20, 30, plafondEntrees);
    }

    @Test
    void cinqTentativesParAdresseEnQuinzeMinutesPuisLeBlocageSeLeve() {
        for (int i = 0; i < 5; i++) {
            limiteur.reserverTentativeConnexion("a@exemple.test", "10.0.0." + i);
        }
        assertThatThrownBy(() -> limiteur.reserverTentativeConnexion("a@exemple.test", "10.0.0.99"))
                .isInstanceOfSatisfying(ErreurApi.class, e -> {
                    assertThat(e.statut().value()).isEqualTo(429);
                    assertThat(e.reessayerDansSecondes()).isBetween(1L, 900L);
                });

        horloge.avancer(Duration.ofMinutes(15));
        assertThatCode(() -> limiteur.reserverTentativeConnexion("a@exemple.test", "10.0.0.99"))
                .doesNotThrowAnyException();
    }

    @Test
    void cinqTentativesParIpBloquentAussiUneAutreAdresse() {
        for (int i = 0; i < 5; i++) {
            limiteur.reserverTentativeConnexion("x" + i + "@exemple.test", "10.1.1.1");
        }
        assertThatThrownBy(() -> limiteur.reserverTentativeConnexion("neuve@exemple.test", "10.1.1.1"))
                .isInstanceOf(ErreurApi.class);
        assertThatCode(() -> limiteur.reserverTentativeConnexion("neuve@exemple.test", "10.2.2.2"))
                .doesNotThrowAnyException();
    }

    @Test
    void uneConnexionReussieRembourseLaTentative() {
        for (int i = 0; i < 20; i++) {
            limiteur.reserverTentativeConnexion("a@exemple.test", "10.0.0.1");
            limiteur.rembourserTentativeConnexion("a@exemple.test", "10.0.0.1");
        }
        assertThatCode(() -> limiteur.reserverTentativeConnexion("a@exemple.test", "10.0.0.1"))
                .doesNotThrowAnyException();
    }

    @Test
    void quandLIpEstBloqueeLaTentativeDeLAdresseEstRendue() {
        for (int i = 0; i < 5; i++) {
            limiteur.reserverTentativeConnexion("x" + i + "@exemple.test", "10.1.1.1");
        }
        assertThatThrownBy(() -> limiteur.reserverTentativeConnexion("victime@exemple.test", "10.1.1.1"))
                .isInstanceOf(ErreurApi.class);

        // L'attaquant bloqué par son IP n'a pas entamé le compteur de la victime.
        for (int i = 0; i < 5; i++) {
            limiteur.reserverTentativeConnexion("victime@exemple.test", "10.9.9." + i);
        }
    }

    @Test
    void desRequetesSimultaneesNeDepassentJamaisLaLimite() throws Exception {
        var executeur = Executors.newFixedThreadPool(32);
        var depart = new CountDownLatch(1);
        var acceptees = new AtomicInteger();
        try {
            var taches = new ArrayList<java.util.concurrent.Future<?>>();
            for (int i = 0; i < 100; i++) {
                taches.add(executeur.submit(() -> {
                    depart.await();
                    try {
                        limiteur.reserverTentativeConnexion("a@exemple.test", "10.0.0.1");
                        acceptees.incrementAndGet();
                    } catch (ErreurApi e) {
                        // refus attendu
                    }
                    return null;
                }));
            }
            depart.countDown();
            for (var tache : taches) {
                tache.get();
            }
        } finally {
            executeur.shutdownNow();
        }
        assertThat(acceptees.get()).isEqualTo(5);
    }

    @Test
    void troisDemandesDeLienParAdresseEnQuinzeMinutes() {
        for (int i = 0; i < 3; i++) {
            limiteur.consommerDemandeLien("a@exemple.test", "10.0.0." + i);
        }
        assertThatThrownBy(() -> limiteur.consommerDemandeLien("a@exemple.test", "10.0.0.50"))
                .isInstanceOf(ErreurApi.class);
        assertThatCode(() -> limiteur.consommerDemandeLien("b@exemple.test", "10.0.0.50"))
                .doesNotThrowAnyException();

        horloge.avancer(Duration.ofMinutes(15));
        assertThatCode(() -> limiteur.consommerDemandeLien("a@exemple.test", "10.0.0.50"))
                .doesNotThrowAnyException();
    }

    @Test
    void lesDemandesDeLienSontAussiLimiteesParIp() {
        for (int i = 0; i < 20; i++) {
            limiteur.consommerDemandeLien("membre" + i + "@exemple.test", "10.3.3.3");
        }
        assertThatThrownBy(() -> limiteur.consommerDemandeLien("encore@exemple.test", "10.3.3.3"))
                .isInstanceOf(ErreurApi.class);
        assertThatCode(() -> limiteur.consommerDemandeLien("encore@exemple.test", "10.4.4.4"))
                .doesNotThrowAnyException();
    }

    @Test
    void lOuvertureDeLiensEstLimiteeParIp() {
        for (int i = 0; i < 30; i++) {
            limiteur.consommerOuvertureLien("10.5.5.5");
        }
        assertThatThrownBy(() -> limiteur.consommerOuvertureLien("10.5.5.5")).isInstanceOf(ErreurApi.class);
        assertThatCode(() -> limiteur.consommerOuvertureLien("10.6.6.6")).doesNotThrowAnyException();
    }

    @Test
    void sousLePlafondUnFlotDAdressesInventeesNeLibereAucunVerrou() {
        var petit = nouveau(10);
        // Un compte visé épuise ses essais (2 compteurs : adresse et IP).
        for (int i = 0; i < 5; i++) {
            petit.reserverTentativeConnexion("victime@exemple.test", "10.0.0.1");
        }
        // 4 demandes d'adresses inventées créent 8 compteurs : on reste à 10, au plafond.
        for (int i = 0; i < 4; i++) {
            petit.consommerDemandeLien("bruit" + i + "@exemple.test", "10.7.7." + i);
        }
        assertThatThrownBy(() -> petit.reserverTentativeConnexion("victime@exemple.test", "10.0.0.2"))
                .as("le verrou de la victime a survécu")
                .isInstanceOf(ErreurApi.class);
    }

    @Test
    void auDelaDuPlafondSeulLEntreeLaPlusAncienneDisparaitEtPasToutLeReste() {
        var petit = nouveau(4);
        petit.reserverTentativeConnexion("ancien@exemple.test", "10.0.0.1"); // 2 compteurs
        for (int i = 0; i < 5; i++) {
            petit.reserverTentativeConnexion("recent@exemple.test", "10.0.0.2"); // 2 compteurs, épuisés, récents
        }
        // Un 5ᵉ compteur dépasse le plafond : le plus ancien (celui d'« ancien ») est évincé, rien d'autre.
        petit.consommerOuvertureLien("10.9.9.9");

        assertThatThrownBy(() -> petit.reserverTentativeConnexion("recent@exemple.test", "10.0.0.3"))
                .as("l'entrée récente et épuisée n'a pas été effacée")
                .isInstanceOf(ErreurApi.class);
    }
}
