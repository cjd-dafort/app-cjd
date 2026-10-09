package mr.cjd.site.auth.infra;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import org.springframework.stereotype.Component;

/** Jetons de 32 octets aléatoires ; seul le hash SHA-256 est conservé en base (R-02). */
@Component
public class TokenGenerator {

    private final SecureRandom random = new SecureRandom();

    /** Valeur à placer dans le lien : 43 caractères base64url, sans remplissage. */
    public String generate() {
        var bytes = new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public byte[] hash(String token) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 indisponible", e);
        }
    }
}
