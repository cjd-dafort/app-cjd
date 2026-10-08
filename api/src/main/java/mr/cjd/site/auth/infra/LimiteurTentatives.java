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
import mr.cjd.site.commun.ErreurApi;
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
public class LimiteurTentatives {

    private final Map<String, Bucket> compteurs;
    private final TimeMeter horloge;
    private final int echecsMax;
    private final int liensMax;
    private final int liensParIpMax;
    private final int ouverturesParIpMax;
    private final Duration fenetre;

    LimiteurTentatives(
            Clock clock,
            @Value("${cjd.auth.echecs-max}") int echecsMax,
            @Value("${cjd.auth.liens-max}") int liensMax,
            @Value("${cjd.auth.fenetre-limite}") Duration fenetre,
            @Value("${cjd.auth.liens-ip-max}") int liensParIpMax,
            @Value("${cjd.auth.ouvertures-ip-max}") int ouverturesParIpMax,
            @Value("${cjd.auth.entrees-max}") int plafondEntrees) {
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
        this.liensParIpMax = liensParIpMax;
        this.ouverturesParIpMax = ouverturesParIpMax;
        this.fenetre = fenetre;
        this.compteurs = Collections.synchronizedMap(new LinkedHashMap<>(16, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, Bucket> plusAncienne) {
                return size() > plafondEntrees;
            }
        });
    }

    /**
     * Réserve une tentative de connexion <b>avant</b> de vérifier le mot de passe (et donc avant le hachage coûteux) :
     * des requêtes simultanées ne peuvent pas dépasser la limite en passant toutes le contrôle avant le premier échec.
     * À rembourser avec {@link #rembourserTentativeConnexion} si la connexion réussit.
     *
     * @throws ErreurApi 429 si l'adresse ou l'IP a épuisé ses essais
     */
    public void reserverTentativeConnexion(String email, String ip) {
        var parAdresse = compteur("echec:email:" + email, echecsMax);
        var sondeAdresse = parAdresse.tryConsumeAndReturnRemaining(1);
        if (!sondeAdresse.isConsumed()) {
            throw ErreurApi.tropDeDemandes(secondes(sondeAdresse.getNanosToWaitForRefill()));
        }
        var sondeIp = compteur("echec:ip:" + ip, echecsMax).tryConsumeAndReturnRemaining(1);
        if (!sondeIp.isConsumed()) {
            parAdresse.addTokens(1);
            throw ErreurApi.tropDeDemandes(secondes(sondeIp.getNanosToWaitForRefill()));
        }
    }

    /** Connexion réussie : la tentative réservée n'était pas un échec. */
    public void rembourserTentativeConnexion(String email, String ip) {
        compteur("echec:email:" + email, echecsMax).addTokens(1);
        compteur("echec:ip:" + ip, echecsMax).addTokens(1);
    }

    /** Hachage indisponible (serveur occupé) : on rend la tentative, ce n'était pas un échec de la personne. */
    public void annulerTentativeConnexion(String email, String ip) {
        rembourserTentativeConnexion(email, ip);
    }

    /** Une demande de lien : limitée par adresse (FR-004) et par IP. @throws ErreurApi 429 */
    public void consommerDemandeLien(String email, String ip) {
        consommer("lien:email:" + email, liensMax);
        consommer("lien:ip:" + ip, liensParIpMax);
    }

    /** Une ouverture de lien (`POST /api/auth/lien/{jeton}`) : limitée par IP. @throws ErreurApi 429 */
    public void consommerOuvertureLien(String ip) {
        consommer("ouverture:ip:" + ip, ouverturesParIpMax);
    }

    /** Remet tous les compteurs à zéro (tests uniquement). */
    public void reinitialiser() {
        compteurs.clear();
    }

    private void consommer(String cle, int capacite) {
        var sonde = compteur(cle, capacite).tryConsumeAndReturnRemaining(1);
        if (!sonde.isConsumed()) {
            throw ErreurApi.tropDeDemandes(secondes(sonde.getNanosToWaitForRefill()));
        }
    }

    private Bucket compteur(String cle, int capacite) {
        synchronized (compteurs) {
            var existant = compteurs.get(cle); // « get » rafraîchit l'ancienneté (ordre d'accès)
            if (existant != null) {
                return existant;
            }
            var nouveau = Bucket.builder()
                    .addLimit(Bandwidth.builder()
                            .capacity(capacite)
                            .refillIntervally(capacite, fenetre)
                            .build())
                    .withCustomTimePrecision(horloge)
                    .build();
            compteurs.put(cle, nouveau);
            return nouveau;
        }
    }

    private static long secondes(long nanos) {
        return Math.max(1, (nanos + 999_999_999L) / 1_000_000_000L);
    }
}
