package mr.cjd.site.messages.infra;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Collections;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.Map;
import mr.cjd.site.messages.domain.SubmissionLimiter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Limitation de débit du formulaire public (R-04) : au plus {@code rate-max} envois par IP sur une fenêtre glissante
 * exacte. En mémoire (une seule instance d'API) ; la table est bornée avec éviction du moins récemment utilisé, comme
 * celle de la connexion. Un envoi refusé n'ajoute pas d'horodatage : il ne prolonge pas la limite.
 */
@Component
public class SlidingWindowLimiter implements SubmissionLimiter {

    private final Clock clock;
    private final int max;
    private final Duration window;
    private final Map<String, Deque<Instant>> sends;

    SlidingWindowLimiter(
            Clock clock,
            @Value("${cjd.messages.rate-max}") int max,
            @Value("${cjd.messages.rate-window}") Duration window,
            @Value("${cjd.messages.rate-entries-max}") int entriesMax) {
        this.clock = clock;
        this.max = max;
        this.window = window;
        this.sends = Collections.synchronizedMap(new LinkedHashMap<>(16, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, Deque<Instant>> oldest) {
                return size() > entriesMax;
            }
        });
    }

    @Override
    public boolean tryAcquire(String ip) {
        var now = clock.instant();
        var limit = now.minus(window);
        synchronized (sends) {
            var times = sends.computeIfAbsent(ip, key -> new ArrayDeque<>());
            while (!times.isEmpty() && !times.peekFirst().isAfter(limit)) {
                times.removeFirst();
            }
            if (times.size() >= max) {
                return false;
            }
            times.addLast(now);
            return true;
        }
    }

    /** Remet tous les compteurs à zéro (tests uniquement). */
    public void reset() {
        sends.clear();
    }
}
