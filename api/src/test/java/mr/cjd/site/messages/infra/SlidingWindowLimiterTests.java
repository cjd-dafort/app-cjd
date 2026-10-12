package mr.cjd.site.messages.infra;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

/** R-04 : 3 envois par IP sur une heure glissante exacte ; un refus ne prolonge pas la limite. */
class SlidingWindowLimiterTests {

    /** Horloge réglable à la main. */
    private static final class Hand extends Clock {
        private Instant now = Instant.parse("2026-10-12T10:00:00Z");

        void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override
        public java.time.ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(java.time.ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    private final Hand clock = new Hand();
    private final SlidingWindowLimiter limiter = new SlidingWindowLimiter(clock, 3, Duration.ofHours(1), 100);

    @Test
    void fourthSendInTheHourIsRefused() {
        assertThat(limiter.tryAcquire("1.2.3.4")).isTrue();
        assertThat(limiter.tryAcquire("1.2.3.4")).isTrue();
        assertThat(limiter.tryAcquire("1.2.3.4")).isTrue();
        assertThat(limiter.tryAcquire("1.2.3.4")).isFalse();
    }

    @Test
    void otherAddressesAreIndependent() {
        for (int i = 0; i < 3; i++) {
            limiter.tryAcquire("1.2.3.4");
        }
        assertThat(limiter.tryAcquire("5.6.7.8")).isTrue();
    }

    @Test
    void windowSlidesExactlyAndRefusalsDoNotExtendIt() {
        limiter.tryAcquire("1.2.3.4"); // 10:00
        clock.advance(Duration.ofMinutes(20));
        limiter.tryAcquire("1.2.3.4"); // 10:20
        limiter.tryAcquire("1.2.3.4"); // 10:20
        clock.advance(Duration.ofMinutes(30));
        assertThat(limiter.tryAcquire("1.2.3.4")).isFalse(); // 10:50, refusé : ne compte pas
        clock.advance(Duration.ofMinutes(10)); // 11:00 : le premier envoi sort de la fenêtre
        assertThat(limiter.tryAcquire("1.2.3.4")).isTrue();
        assertThat(limiter.tryAcquire("1.2.3.4")).isFalse();
    }

    @Test
    void tableIsBoundedByEvictingTheLeastRecentlyUsed() {
        var small = new SlidingWindowLimiter(clock, 1, Duration.ofHours(1), 2);
        small.tryAcquire("a");
        small.tryAcquire("b");
        small.tryAcquire("c"); // évince « a »

        assertThat(small.tryAcquire("a")).isTrue();
        assertThat(small.tryAcquire("c")).isFalse();
    }
}
