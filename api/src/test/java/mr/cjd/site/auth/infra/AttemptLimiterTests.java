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
import mr.cjd.site.common.ApiError;
import org.junit.jupiter.api.Test;

class AttemptLimiterTests {

    /** Horloge réglable : fait avancer le temps sans attendre. */
    static class AdjustableClock extends Clock {
        private volatile Instant now = Instant.parse("2026-10-08T10:00:00Z");

        void advance(Duration duration) {
            now = now.plus(duration);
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
            return now;
        }
    }

    private final AdjustableClock clock = new AdjustableClock();
    private final AttemptLimiter limiter = fresh(10_000);

    private AttemptLimiter fresh(int entriesCap) {
        return new AttemptLimiter(clock, 5, 3, Duration.ofMinutes(15), 20, 30, entriesCap);
    }

    @Test
    void fiveAttemptsPerAddressInFifteenMinutesThenBlockLifts() {
        for (int i = 0; i < 5; i++) {
            limiter.reserveLoginAttempt("a@exemple.test", "10.0.0." + i);
        }
        assertThatThrownBy(() -> limiter.reserveLoginAttempt("a@exemple.test", "10.0.0.99"))
                .isInstanceOfSatisfying(ApiError.class, e -> {
                    assertThat(e.status().value()).isEqualTo(429);
                    assertThat(e.retryInSeconds()).isBetween(1L, 900L);
                });

        clock.advance(Duration.ofMinutes(15));
        assertThatCode(() -> limiter.reserveLoginAttempt("a@exemple.test", "10.0.0.99"))
                .doesNotThrowAnyException();
    }

    @Test
    void fiveAttemptsPerIpAlsoBlockAnotherAddress() {
        for (int i = 0; i < 5; i++) {
            limiter.reserveLoginAttempt("x" + i + "@exemple.test", "10.1.1.1");
        }
        assertThatThrownBy(() -> limiter.reserveLoginAttempt("neuve@exemple.test", "10.1.1.1"))
                .isInstanceOf(ApiError.class);
        assertThatCode(() -> limiter.reserveLoginAttempt("neuve@exemple.test", "10.2.2.2"))
                .doesNotThrowAnyException();
    }

    @Test
    void successfulLoginRefundsAttempt() {
        for (int i = 0; i < 20; i++) {
            limiter.reserveLoginAttempt("a@exemple.test", "10.0.0.1");
            limiter.refundLoginAttempt("a@exemple.test", "10.0.0.1");
        }
        assertThatCode(() -> limiter.reserveLoginAttempt("a@exemple.test", "10.0.0.1"))
                .doesNotThrowAnyException();
    }

    @Test
    void whenIpIsBlockedAddressAttemptIsGivenBack() {
        for (int i = 0; i < 5; i++) {
            limiter.reserveLoginAttempt("x" + i + "@exemple.test", "10.1.1.1");
        }
        assertThatThrownBy(() -> limiter.reserveLoginAttempt("victime@exemple.test", "10.1.1.1"))
                .isInstanceOf(ApiError.class);

        // L'attaquant bloqué par son IP n'a pas entamé le compteur de la victime.
        for (int i = 0; i < 5; i++) {
            limiter.reserveLoginAttempt("victime@exemple.test", "10.9.9." + i);
        }
    }

    @Test
    void concurrentRequestsNeverExceedLimit() throws Exception {
        var executor = Executors.newFixedThreadPool(32);
        var start = new CountDownLatch(1);
        var accepted = new AtomicInteger();
        try {
            var tasks = new ArrayList<java.util.concurrent.Future<?>>();
            for (int i = 0; i < 100; i++) {
                tasks.add(executor.submit(() -> {
                    start.await();
                    try {
                        limiter.reserveLoginAttempt("a@exemple.test", "10.0.0.1");
                        accepted.incrementAndGet();
                    } catch (ApiError e) {
                        // refus attendu
                    }
                    return null;
                }));
            }
            start.countDown();
            for (var task : tasks) {
                task.get();
            }
        } finally {
            executor.shutdownNow();
        }
        assertThat(accepted.get()).isEqualTo(5);
    }

    @Test
    void threeLinkRequestsPerAddressInFifteenMinutes() {
        for (int i = 0; i < 3; i++) {
            limiter.consumeLinkRequest("a@exemple.test", "10.0.0." + i);
        }
        assertThatThrownBy(() -> limiter.consumeLinkRequest("a@exemple.test", "10.0.0.50"))
                .isInstanceOf(ApiError.class);
        assertThatCode(() -> limiter.consumeLinkRequest("b@exemple.test", "10.0.0.50"))
                .doesNotThrowAnyException();

        clock.advance(Duration.ofMinutes(15));
        assertThatCode(() -> limiter.consumeLinkRequest("a@exemple.test", "10.0.0.50"))
                .doesNotThrowAnyException();
    }

    @Test
    void linkRequestsAreAlsoLimitedPerIp() {
        for (int i = 0; i < 20; i++) {
            limiter.consumeLinkRequest("member" + i + "@exemple.test", "10.3.3.3");
        }
        assertThatThrownBy(() -> limiter.consumeLinkRequest("encore@exemple.test", "10.3.3.3"))
                .isInstanceOf(ApiError.class);
        assertThatCode(() -> limiter.consumeLinkRequest("encore@exemple.test", "10.4.4.4"))
                .doesNotThrowAnyException();
    }

    @Test
    void linkOpeningIsLimitedPerIp() {
        for (int i = 0; i < 30; i++) {
            limiter.consumeLinkOpening("10.5.5.5");
        }
        assertThatThrownBy(() -> limiter.consumeLinkOpening("10.5.5.5")).isInstanceOf(ApiError.class);
        assertThatCode(() -> limiter.consumeLinkOpening("10.6.6.6")).doesNotThrowAnyException();
    }

    @Test
    void underCapStreamOfInventedAddressesReleasesNoLock() {
        var small = fresh(10);
        // Un compte visé épuise ses essais (2 compteurs : adresse et IP).
        for (int i = 0; i < 5; i++) {
            small.reserveLoginAttempt("victime@exemple.test", "10.0.0.1");
        }
        // 4 demandes d'adresses inventées créent 8 compteurs : on reste à 10, au plafond.
        for (int i = 0; i < 4; i++) {
            small.consumeLinkRequest("bruit" + i + "@exemple.test", "10.7.7." + i);
        }
        assertThatThrownBy(() -> small.reserveLoginAttempt("victime@exemple.test", "10.0.0.2"))
                .as("le verrou de la victime a survécu")
                .isInstanceOf(ApiError.class);
    }

    @Test
    void overCapOnlyOldestEntryDisappearsNotEverythingElse() {
        var small = fresh(4);
        small.reserveLoginAttempt("ancien@exemple.test", "10.0.0.1"); // 2 compteurs
        for (int i = 0; i < 5; i++) {
            small.reserveLoginAttempt("recent@exemple.test", "10.0.0.2"); // 2 compteurs, épuisés, récents
        }
        // Un 5ᵉ compteur dépasse le plafond : le plus ancien (celui d'« ancien ») est évincé, rien d'autre.
        small.consumeLinkOpening("10.9.9.9");

        assertThatThrownBy(() -> small.reserveLoginAttempt("recent@exemple.test", "10.0.0.3"))
                .as("l'entrée récente et épuisée n'a pas été effacée")
                .isInstanceOf(ApiError.class);
    }
}
