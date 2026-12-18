package mr.cjd.site.cards.infra;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.TimeMeter;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import mr.cjd.site.common.ApiError;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Limite des vérifications publiques (research.md R-06) : {@code cjd.cards.verify-max} requêtes par minute et par IP,
 * en mémoire, table bornée avec éviction du moins récemment utilisé (modèle : {@code AttemptLimiter}). L'adresse IP
 * ne sert que de clé en mémoire : elle n'est ni journalisée ni enregistrée.
 */
@Component
public class VerificationLimiter {

    private static final Duration WINDOW = Duration.ofMinutes(1);

    private final Map<String, Bucket> counters;
    private final TimeMeter clock;
    private final int max;

    VerificationLimiter(
            Clock clock,
            @Value("${cjd.cards.verify-max:20}") int max,
            @Value("${cjd.cards.entries-max:10000}") int entriesCap) {
        this.clock = new TimeMeter() {
            @Override
            public long currentTimeNanos() {
                Instant now = clock.instant();
                return now.getEpochSecond() * 1_000_000_000L + now.getNano();
            }

            @Override
            public boolean isWallClockBased() {
                return true;
            }
        };
        this.max = max;
        this.counters = Collections.synchronizedMap(new LinkedHashMap<>(16, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, Bucket> oldest) {
                return size() > entriesCap;
            }
        });
    }

    /** @throws ApiError 429 « Trop de vérifications » avec {@code Retry-After: 60} */
    public void consume(String ip) {
        if (!counter(ip).tryConsume(1)) {
            throw new ApiError(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Trop de vérifications",
                    "Réessayez dans une minute.",
                    WINDOW.toSeconds(),
                    List.of());
        }
    }

    public void reset() {
        counters.clear();
    }

    private Bucket counter(String ip) {
        synchronized (counters) {
            return counters.computeIfAbsent(
                    ip,
                    key -> Bucket.builder()
                            .addLimit(Bandwidth.builder()
                                    .capacity(max)
                                    .refillIntervally(max, WINDOW)
                                    .build())
                            .withCustomTimePrecision(clock)
                            .build());
        }
    }
}
