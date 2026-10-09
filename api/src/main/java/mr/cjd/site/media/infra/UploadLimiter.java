package mr.cjd.site.media.infra;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.TimeMeter;
import java.time.Clock;
import java.time.Duration;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.common.ApiError;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Limite le nombre d'envois de médias par utilisateur (R-13 : 20 par minute). En mémoire, comme les autres limites :
 * une seule instance d'API en V1. La table est bornée (éviction du moins récemment utilisé).
 */
@Component
public class UploadLimiter {

    private static final int MAX_ENTRIES = 1000;

    private final Map<UUID, Bucket> counters = Collections.synchronizedMap(new LinkedHashMap<>(16, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<UUID, Bucket> oldest) {
            return size() > MAX_ENTRIES;
        }
    });

    private final TimeMeter clock;
    private final int perMinute;

    UploadLimiter(Clock clock, @Value("${cjd.media.uploads-by-minute}") int perMinute) {
        this.perMinute = perMinute;
        this.clock = new TimeMeter() {
            @Override
            public long currentTimeNanos() {
                var now = clock.instant();
                return now.getEpochSecond() * 1_000_000_000L + now.getNano();
            }

            @Override
            public boolean isWallClockBased() {
                return true;
            }
        };
    }

    /** @throws ApiError 429 avec {@code Retry-After} si l'utilisateur a épuisé ses envois de la minute */
    public void reserve(UUID user) {
        Bucket counter;
        synchronized (counters) {
            counter = counters.computeIfAbsent(
                    user,
                    id -> Bucket.builder()
                            .addLimit(Bandwidth.builder()
                                    .capacity(perMinute)
                                    .refillIntervally(perMinute, Duration.ofMinutes(1))
                                    .build())
                            .withCustomTimePrecision(clock)
                            .build());
        }
        var probe = counter.tryConsumeAndReturnRemaining(1);
        if (!probe.isConsumed()) {
            long seconds = Math.max(1, (probe.getNanosToWaitForRefill() + 999_999_999L) / 1_000_000_000L);
            throw ApiError.tooManyRequests(seconds);
        }
    }

    /** Pour les tests : remet tous les compteurs à zéro. */
    public void reset() {
        counters.clear();
    }
}
