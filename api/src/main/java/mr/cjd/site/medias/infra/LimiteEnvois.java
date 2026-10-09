package mr.cjd.site.medias.infra;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.TimeMeter;
import java.time.Clock;
import java.time.Duration;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import mr.cjd.site.commun.ErreurApi;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Limite le nombre d'envois de médias par utilisateur (R-13 : 20 par minute). En mémoire, comme les autres limites :
 * une seule instance d'API en V1. La table est bornée (éviction du moins récemment utilisé).
 */
@Component
public class LimiteEnvois {

    private static final int ENTREES_MAX = 1000;

    private final Map<UUID, Bucket> compteurs = Collections.synchronizedMap(new LinkedHashMap<>(16, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<UUID, Bucket> plusAncienne) {
            return size() > ENTREES_MAX;
        }
    });

    private final TimeMeter horloge;
    private final int parMinute;

    LimiteEnvois(Clock clock, @Value("${cjd.medias.envois-par-minute}") int parMinute) {
        this.parMinute = parMinute;
        this.horloge = new TimeMeter() {
            @Override
            public long currentTimeNanos() {
                var maintenant = clock.instant();
                return maintenant.getEpochSecond() * 1_000_000_000L + maintenant.getNano();
            }

            @Override
            public boolean isWallClockBased() {
                return true;
            }
        };
    }

    /** @throws ErreurApi 429 avec {@code Retry-After} si l'utilisateur a épuisé ses envois de la minute */
    public void reserver(UUID utilisateur) {
        Bucket compteur;
        synchronized (compteurs) {
            compteur = compteurs.computeIfAbsent(
                    utilisateur,
                    id -> Bucket.builder()
                            .addLimit(Bandwidth.builder()
                                    .capacity(parMinute)
                                    .refillIntervally(parMinute, Duration.ofMinutes(1))
                                    .build())
                            .withCustomTimePrecision(horloge)
                            .build());
        }
        var sonde = compteur.tryConsumeAndReturnRemaining(1);
        if (!sonde.isConsumed()) {
            long secondes = Math.max(1, (sonde.getNanosToWaitForRefill() + 999_999_999L) / 1_000_000_000L);
            throw ErreurApi.tropDeDemandes(secondes);
        }
    }

    /** Pour les tests : remet tous les compteurs à zéro. */
    public void reinitialiser() {
        compteurs.clear();
    }
}
