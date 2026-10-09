package mr.cjd.site.contenus.infra;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;

/**
 * Jeton signé (HMAC-SHA256) qui autorise la lecture de la version de travail de l'accroche pendant quelques minutes
 * (R-04). Il est délivré à un administrateur connecté ; le site SSR n'ayant pas sa session, c'est le jeton qui porte
 * l'autorisation. Forme : {@code base64url(finalité|expiration) . base64url(signature)}.
 *
 * <p>La clé vient de {@code cjd.apercu.secret} (32 octets au moins). Vide : en profil {@code prod} l'application refuse
 * de démarrer ; sinon une clé aléatoire est générée (les aperçus ne survivent pas à un redémarrage). La clé n'est
 * jamais écrite dans les journaux.
 */
@Component
public class JetonApercu {

    private static final Logger JOURNAL = LoggerFactory.getLogger(JetonApercu.class);
    private static final String ALGORITHME = "HmacSHA256";
    private static final String FINALITE = "accroche";
    private static final int LONGUEUR_MAX = 512;
    private static final int OCTETS_MIN = 32;

    private final SecretKeySpec cle;
    private final Duration duree;
    private final Clock horloge;

    public JetonApercu(
            @Value("${cjd.apercu.secret:}") String secret,
            @Value("${cjd.apercu.duree:10m}") Duration duree,
            Clock horloge,
            Environment environnement) {
        this.duree = duree;
        this.horloge = horloge;
        byte[] octets;
        if (secret == null || secret.isBlank()) {
            if (environnement.acceptsProfiles(Profiles.of("prod"))) {
                throw new IllegalStateException(
                        "CJD_APERCU_SECRET est obligatoire en production (32 octets aléatoires : openssl rand -hex 32).");
            }
            octets = new byte[OCTETS_MIN];
            new SecureRandom().nextBytes(octets);
            JOURNAL.warn("CJD_APERCU_SECRET est vide : clé d'aperçu aléatoire, valable jusqu'au prochain démarrage.");
        } else {
            octets = secret.getBytes(StandardCharsets.UTF_8);
            if (octets.length < OCTETS_MIN) {
                throw new IllegalStateException("CJD_APERCU_SECRET doit faire au moins 32 octets.");
            }
        }
        this.cle = new SecretKeySpec(octets, ALGORITHME);
    }

    /** Instant d'expiration d'un jeton créé maintenant. */
    public Instant expirationDepuisMaintenant() {
        return horloge.instant().plus(duree);
    }

    /** Jeton valable jusqu'à {@code expiration}. */
    public String creer(Instant expiration) {
        var charge = (FINALITE + "|" + expiration.getEpochSecond()).getBytes(StandardCharsets.UTF_8);
        return encoder(charge) + "." + encoder(signer(charge));
    }

    /** Vrai si le jeton est authentique, de la bonne finalité et non expiré. Jamais d'exception. */
    public boolean verifier(String jeton) {
        if (jeton == null || jeton.isEmpty() || jeton.length() > LONGUEUR_MAX) {
            return false;
        }
        var parties = jeton.split("\\.", -1);
        if (parties.length != 2) {
            return false;
        }
        try {
            var charge = Base64.getUrlDecoder().decode(parties[0]);
            var signature = Base64.getUrlDecoder().decode(parties[1]);
            // Comparaison en temps constant : on ne révèle rien sur la signature attendue.
            if (!MessageDigest.isEqual(signer(charge), signature)) {
                return false;
            }
            var contenu = new String(charge, StandardCharsets.UTF_8).split("\\|", -1);
            if (contenu.length != 2 || !FINALITE.equals(contenu[0])) {
                return false;
            }
            return Instant.ofEpochSecond(Long.parseLong(contenu[1])).isAfter(horloge.instant());
        } catch (IllegalArgumentException e) {
            return false; // Base64 ou nombre illisible
        }
    }

    private byte[] signer(byte[] charge) {
        try {
            var mac = Mac.getInstance(ALGORITHME);
            mac.init(cle);
            return mac.doFinal(charge);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Signature impossible", e);
        }
    }

    private static String encoder(byte[] octets) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(octets);
    }
}
