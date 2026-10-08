package mr.cjd.site.auth.infra;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.TimeMeter;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import mr.cjd.site.commun.ErreurApi;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Limitation de débit en mémoire (une seule instance d'API, R-05) : 5 échecs / 15 min par adresse et par IP,
 * 3 demandes de lien / 15 min par adresse (FR-004). Les compteurs sont perdus au redémarrage.
 */
@Component
public class LimiteurTentatives {

    private static final int PLAFOND_ENTREES = 10_000;

    private final ConcurrentHashMap<String, Bucket> compteurs = new ConcurrentHashMap<>();
    private final TimeMeter horloge;
    private final int echecsMax;
    private final int liensMax;
    private final Duration fenetre;

    LimiteurTentatives(
            Clock clock,
            @Value("${cjd.auth.echecs-max}") int echecsMax,
            @Value("${cjd.auth.liens-max}") int liensMax,
            @Value("${cjd.auth.fenetre-limite}") Duration fenetre) {
        this.horloge = new TimeMeter() {
            @Override
            public long currentTimeNanos() {
                Instant maintenant = clock.instant();
                return maintenant.getEpochSecond() * 1_000_000_000L + maintenant.getNano();
            }

            @Override
            public boolean isWallClockBased() {
                return true;
            }
        };
        this.echecsMax = echecsMax;
        this.liensMax = liensMax;
        this.fenetre = fenetre;
    }

    /** Refuse (429) si l'adresse ou l'IP a épuisé ses échecs ; ne consomme rien. */
    public void verifierConnexionPossible(String email, String ip) {
        for (var cle : new String[] {"echec:email:" + email, "echec:ip:" + ip}) {
            var sonde = compteur(cle, echecsMax).estimateAbilityToConsume(1);
            if (!sonde.canBeConsumed()) {
                throw ErreurApi.tropDeDemandes(secondes(sonde.getNanosToWaitForRefill()));
            }
        }
    }

    public void enregistrerEchec(String email, String ip) {
        compteur("echec:email:" + email, echecsMax).tryConsume(1);
        compteur("echec:ip:" + ip, echecsMax).tryConsume(1);
    }

    /** Consomme une demande de lien pour cette adresse, ou refuse (429). */
    public void consommerDemandeLien(String email) {
        var sonde = compteur("lien:email:" + email, liensMax).tryConsumeAndReturnRemaining(1);
        if (!sonde.isConsumed()) {
            throw ErreurApi.tropDeDemandes(secondes(sonde.getNanosToWaitForRefill()));
        }
    }

    /** Remet tous les compteurs à zéro (tests uniquement). */
    public void reinitialiser() {
        compteurs.clear();
    }

    private Bucket compteur(String cle, int capacite) {
        if (compteurs.size() > PLAFOND_ENTREES) {
            compteurs.clear(); // protège la mémoire contre un flot d'adresses inventées
        }
        return compteurs.computeIfAbsent(
                cle,
                k -> Bucket.builder()
                        .addLimit(Bandwidth.builder()
                                .capacity(capacite)
                                .refillIntervally(capacite, fenetre)
                                .build())
                        .withCustomTimePrecision(horloge)
                        .build());
    }

    private static long secondes(long nanos) {
        return Math.max(1, (nanos + 999_999_999L) / 1_000_000_000L);
    }
}
