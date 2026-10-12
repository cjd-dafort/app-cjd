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
    private static final String GLOBAL = "*";

    private final int max;
    private final int globalMax;
    private final Duration window;
    private final Map<String, Deque<Instant>> sends;

    SlidingWindowLimiter(
            Clock clock,
            @Value("${cjd.messages.rate-max}") int max,
            @Value("${cjd.messages.rate-global-max}") int globalMax,
            @Value("${cjd.messages.rate-window}") Duration window,
            @Value("${cjd.messages.rate-entries-max}") int entriesMax) {
        this.clock = clock;
        this.max = max;
        this.globalMax = globalMax;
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
        var key = key(ip);
        synchronized (sends) {
            var times = recent(key, limit);
            var all = recent(GLOBAL, limit);
            if (times.size() >= max || all.size() >= globalMax) {
                return false;
            }
            times.addLast(now);
            all.addLast(now);
            return true;
        }
    }

    private Deque<Instant> recent(String key, Instant limit) {
        var times = sends.computeIfAbsent(key, k -> new ArrayDeque<>());
        while (!times.isEmpty() && !times.peekFirst().isAfter(limit)) {
            times.removeFirst();
        }
        return times;
    }

    /**
     * Clé de limitation : l'adresse IPv4 entière ; pour une IPv6, son préfixe /64 (un abonné en possède 2^64 adresses,
     * changer d'adresse ne doit pas contourner la limite).
     */
    static String key(String ip) {
        if (ip != null && ip.contains(":")) {
            try {
                var bytes = java.net.InetAddress.getByName(ip).getAddress();
                var prefix = new StringBuilder("v6:");
                for (int i = 0; i < Math.min(8, bytes.length); i++) {
                    prefix.append(String.format("%02x", bytes[i]));
                }
                return prefix.toString();
            } catch (java.net.UnknownHostException e) {
                return ip;
            }
        }
        return ip == null ? "?" : ip;
    }

    /** Remet tous les compteurs à zéro (tests uniquement). */
    public void reset() {
        sends.clear();
    }
}
