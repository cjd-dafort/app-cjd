package mr.cjd.site.media.infra;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;
import mr.cjd.site.common.ApiError;
import org.junit.jupiter.api.Test;

class UploadLimiterTests {

    /** Horloge réglable à la main. */
    private static final class ManualClock extends Clock {
        private Instant now = Instant.parse("2026-10-09T10:00:00Z");

        void advance(Duration duration) {
            now = now.plus(duration);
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
            return now;
        }
    }

    @Test
    void thereAreTenUploadsPerMinuteAndPerUserThen429() {
        var clock = new ManualClock();
        var limit = new UploadLimiter(clock, 20);
        var marie = UUID.randomUUID();
        var omar = UUID.randomUUID();

        for (int i = 0; i < 20; i++) {
            limit.reserve(marie);
        }
        assertThatThrownBy(() -> limit.reserve(marie)).isInstanceOfSatisfying(ApiError.class, e -> {
            assertThat(e.status().value()).isEqualTo(429);
            assertThat(e.retryInSeconds()).isPositive();
        });
        // Un autre utilisateur n'est pas concerné.
        assertThatCode(() -> limit.reserve(omar)).doesNotThrowAnyException();
    }

    @Test
    void limitRenewsAfterOneMinute() {
        var clock = new ManualClock();
        var limit = new UploadLimiter(clock, 2);
        var marie = UUID.randomUUID();
        limit.reserve(marie);
        limit.reserve(marie);
        assertThatThrownBy(() -> limit.reserve(marie)).isInstanceOf(ApiError.class);

        clock.advance(Duration.ofSeconds(61));

        assertThatCode(() -> limit.reserve(marie)).doesNotThrowAnyException();
    }
}
