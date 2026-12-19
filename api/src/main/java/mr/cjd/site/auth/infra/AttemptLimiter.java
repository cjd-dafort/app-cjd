package mr.cjd.site.auth.infra;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.TimeMeter;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import mr.cjd.site.common.ApiError;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Limitation de débit en mémoire (une seule instance d'API, R-05) : 5 échecs / 15 min par adresse et par IP pour la
 * connexion ; 3 demandes de lien / 15 min par adresse (FR-004) ; plafonds par IP sur les demandes de lien et sur
 * l'ouverture de liens. Les compteurs sont perdus au redémarrage.
 *
 * <p>La table des compteurs est bornée avec éviction du moins récemment utilisé : au plafond, on ne perd que les
 * entrées les plus anciennes, jamais tout d'un coup (sinon un flot d'adresses inventées remettrait à zéro le verrou
 * d'un compte visé).
 */
@Component
public class AttemptLimiter {

    private final Map<String, Bucket> counters;
    private final TimeMeter clock;
    private final int maxFailures;
    private final int maxLinks;
    private final int maxLinksPerIp;
    private final int maxOpeningsPerIp;
    private final Duration window;

    AttemptLimiter(
            Clock clock,
            @Value("${cjd.auth.failures-max}") int maxFailures,
            @Value("${cjd.auth.links-max}") int maxLinks,
            @Value("${cjd.auth.window-limit}") Duration window,
            @Value("${cjd.auth.links-ip-max}") int maxLinksPerIp,
            @Value("${cjd.auth.openings-ip-max}") int maxOpeningsPerIp,
            @Value("${cjd.auth.entries-max}") int entriesCap) {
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
        this.maxFailures = maxFailures;
        this.maxLinks = maxLinks;
        this.maxLinksPerIp = maxLinksPerIp;
        this.maxOpeningsPerIp = maxOpeningsPerIp;
        this.window = window;
        this.counters = Collections.synchronizedMap(new LinkedHashMap<>(16, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, Bucket> oldest) {
                return size() > entriesCap;
            }
        });
    }

    /**
     * Réserve une tentative de connexion <b>avant</b> de vérifier le mot de passe (et donc avant le hachage coûteux) :
     * des requêtes simultanées ne peuvent pas dépasser la limite en passant toutes le contrôle avant le premier échec.
     * À rembourser avec {@link #refundLoginAttempt} si la connexion réussit.
     *
     * @throws ApiError 429 si l'adresse ou l'IP a épuisé ses essais
     */
    public void reserveLoginAttempt(String email, String ip) {
        var byAddress = counter("failure:email:" + email, maxFailures);
        var probeAddress = byAddress.tryConsumeAndReturnRemaining(1);
        if (!probeAddress.isConsumed()) {
            throw ApiError.tooManyRequests(seconds(probeAddress.getNanosToWaitForRefill()));
        }
        var probeIp = counter("failure:ip:" + ip, maxFailures).tryConsumeAndReturnRemaining(1);
        if (!probeIp.isConsumed()) {
            byAddress.addTokens(1);
            throw ApiError.tooManyRequests(seconds(probeIp.getNanosToWaitForRefill()));
        }
    }

    /** Connexion réussie : la tentative réservée n'était pas un échec. */
    public void refundLoginAttempt(String email, String ip) {
        counter("failure:email:" + email, maxFailures).addTokens(1);
        counter("failure:ip:" + ip, maxFailures).addTokens(1);
    }

    /** Hachage indisponible (serveur occupé) : on rend la tentative, ce n'était pas un échec de la personne. */
    public void cancelLoginAttempt(String email, String ip) {
        refundLoginAttempt(email, ip);
    }

    /** Une demande de lien : limitée par adresse (FR-004) et par IP. @throws ApiError 429 */
    public void consumeLinkRequest(String email, String ip) {
        consumeLinkRequest(email, ip, false);
    }

    /**
     * Comme {@link #consumeLinkRequest(String, String)}, mais avec {@code silentByAddress} le dépassement par adresse
     * n'est pas une erreur : retourne {@code false} (l'appelant répond sans rien envoyer). La limite par IP reste 429.
     *
     * @return {@code false} si l'adresse a épuisé ses demandes et que le refus doit rester silencieux
     */
    public boolean consumeLinkRequest(String email, String ip, boolean silentByAddress) {
        var probe = counter("link:email:" + email, maxLinks).tryConsumeAndReturnRemaining(1);
        if (!probe.isConsumed() && !silentByAddress) {
            throw ApiError.tooManyRequests(seconds(probe.getNanosToWaitForRefill()));
        }
        consume("link:ip:" + ip, maxLinksPerIp);
        return probe.isConsumed();
    }

    /** Une ouverture de lien (`POST /api/auth/lien/{jeton}`) : limitée par IP. @throws ApiError 429 */
    public void consumeLinkOpening(String ip) {
        consume("opening:ip:" + ip, maxOpeningsPerIp);
    }

    /** Remet tous les compteurs à zéro (tests uniquement). */
    public void reset() {
        counters.clear();
    }

    private void consume(String key, int capacity) {
        var probe = counter(key, capacity).tryConsumeAndReturnRemaining(1);
        if (!probe.isConsumed()) {
            throw ApiError.tooManyRequests(seconds(probe.getNanosToWaitForRefill()));
        }
    }

    private Bucket counter(String key, int capacity) {
        synchronized (counters) {
            var existing = counters.get(key); // « get » rafraîchit l'ancienneté (ordre d'accès)
            if (existing != null) {
                return existing;
            }
            var fresh = Bucket.builder()
                    .addLimit(Bandwidth.builder()
                            .capacity(capacity)
                            .refillIntervally(capacity, window)
                            .build())
                    .withCustomTimePrecision(clock)
                    .build();
            counters.put(key, fresh);
            return fresh;
        }
    }

    private static long seconds(long nanos) {
        return Math.max(1, (nanos + 999_999_999L) / 1_000_000_000L);
    }
}
