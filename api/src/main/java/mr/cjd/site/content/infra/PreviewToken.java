package mr.cjd.site.content.infra;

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
 * Jeton signé (HMAC-SHA256) qui autorise la lecture d'une version de travail pendant quelques minutes (SPEC 004 R-04,
 * SPEC 005 R-04). Il est délivré à un administrateur connecté ; le site SSR n'ayant pas sa session, c'est le jeton qui
 * porte l'autorisation. Forme : {@code base64url(finalité|expiration) . base64url(signature)}. La <b>finalité</b> dit
 * quel contenu il ouvre ({@link #HERO}, {@link #FINDINGS}, {@link #forAction}) : un jeton du constat n'ouvre pas le brouillon de
 * l'accroche, et réciproquement.
 *
 * <p>La clé vient de {@code cjd.preview.secret} (32 octets au moins). Vide : en profil {@code prod} l'application refuse
 * de démarrer ; sinon une clé aléatoire est générée (les aperçus ne survivent pas à un redémarrage). La clé n'est
 * jamais écrite dans les journaux.
 */
@Component
public class PreviewToken implements mr.cjd.site.content.api.PreviewTokens {

    private static final Logger AUDIT_LOG = LoggerFactory.getLogger(PreviewToken.class);
    private static final String ALGORITHM = "HmacSHA256";
    private static final int LENGTH_MAX = 512;
    private static final int MIN_BYTES = 32;

    /** Finalité : version de travail de l'accroche (SPEC 004). */
    public static final String HERO = "hero";

    /** Finalité : version de travail du constat et des résultats (SPEC 005). */
    public static final String FINDINGS = "findings";

    /** Préfixe de finalité : version de travail d'<b>une</b> action (SPEC 006), suivi de son identifiant. */
    public static final String ACTION_PREFIX = "action:";

    /** Finalité d'aperçu d'une action : un jeton n'ouvre que le brouillon de cette action-là. */
    public static String forAction(java.util.UUID id) {
        return ACTION_PREFIX + id;
    }

    private final SecretKeySpec key;
    private final Duration duration;
    private final Clock clock;

    public PreviewToken(
            @Value("${cjd.preview.secret:}") String secret,
            @Value("${cjd.preview.duration:10m}") Duration duration,
            Clock clock,
            Environment environment) {
        this.duration = duration;
        this.clock = clock;
        byte[] bytes;
        if (secret == null || secret.isBlank()) {
            if (environment.acceptsProfiles(Profiles.of("prod", "staging"))) {
                throw new IllegalStateException(
                        "CJD_PREVIEW_SECRET est obligatoire en production et en recette (32 octets aléatoires : openssl rand -hex 32).");
            }
            bytes = new byte[MIN_BYTES];
            new SecureRandom().nextBytes(bytes);
            AUDIT_LOG.warn(
                    "CJD_PREVIEW_SECRET est vide : clé d'aperçu aléatoire, valable jusqu'au prochain démarrage.");
        } else {
            bytes = secret.getBytes(StandardCharsets.UTF_8);
            if (bytes.length < MIN_BYTES) {
                throw new IllegalStateException("CJD_PREVIEW_SECRET doit faire au moins 32 octets.");
            }
        }
        this.key = new SecretKeySpec(bytes, ALGORITHM);
    }

    /** Instant d'expiration d'un jeton créé maintenant. */
    public Instant expirationFromNow() {
        return clock.instant().plus(duration);
    }

    /** Jeton de finalité {@code purpose}, valable jusqu'à {@code expiration}. */
    public String create(String purpose, Instant expiration) {
        var payload = (purpose + "|" + expiration.getEpochSecond()).getBytes(StandardCharsets.UTF_8);
        return encoder(payload) + "." + encoder(sign(payload));
    }

    /** Vrai si le jeton est authentique, de finalité {@code purpose} et non expiré. Jamais d'exception. */
    public boolean verify(String token, String purpose) {
        if (token == null || token.isEmpty() || token.length() > LENGTH_MAX) {
            return false;
        }
        var parts = token.split("\\.", -1);
        if (parts.length != 2) {
            return false;
        }
        try {
            var payload = Base64.getUrlDecoder().decode(parts[0]);
            var signature = Base64.getUrlDecoder().decode(parts[1]);
            // Comparaison en temps constant : on ne révèle rien sur la signature attendue.
            if (!MessageDigest.isEqual(sign(payload), signature)) {
                return false;
            }
            var content = new String(payload, StandardCharsets.UTF_8).split("\\|", -1);
            if (content.length != 2 || !purpose.equals(content[0])) {
                return false;
            }
            return Instant.ofEpochSecond(Long.parseLong(content[1])).isAfter(clock.instant());
        } catch (IllegalArgumentException e) {
            return false; // Base64 ou nombre illisible
        }
    }

    /**
     * La finalité portée par un jeton authentique et non expiré, ou vide. Sert quand la finalité attendue dépend du jeton
     * (aperçu d'une action parmi d'autres) ; la signature est vérifiée comme par {@link #verify}.
     */
    @Override
    public Issued issue(String purpose) {
        var expiration = expirationFromNow();
        return new Issued(create(purpose, expiration), expiration);
    }

    @Override
    public java.util.Optional<String> purposeOf(String token) {
        if (token == null || token.isEmpty() || token.length() > LENGTH_MAX) {
            return java.util.Optional.empty();
        }
        var parts = token.split("\\.", -1);
        if (parts.length != 2) {
            return java.util.Optional.empty();
        }
        try {
            var content = new String(Base64.getUrlDecoder().decode(parts[0]), StandardCharsets.UTF_8).split("\\|", -1);
            if (content.length != 2) {
                return java.util.Optional.empty();
            }
            return verify(token, content[0]) ? java.util.Optional.of(content[0]) : java.util.Optional.empty();
        } catch (IllegalArgumentException e) {
            return java.util.Optional.empty();
        }
    }

    private byte[] sign(byte[] payload) {
        try {
            var mac = Mac.getInstance(ALGORITHM);
            mac.init(key);
            return mac.doFinal(payload);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Signature impossible", e);
        }
    }

    private static String encoder(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
