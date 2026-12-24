package mr.cjd.site.auth.infra;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.time.Clock;
import java.util.Base64;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import mr.cjd.site.common.ActivityPerformed;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.session.Session;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Liste et ferme les sessions d'un compte (désactivation, mot de passe, écran « Mon compte »), R-01 et R-02. */
@Component
public class RevocationSessions {

    /** Session d'un compte, avec un identifiant opaque (jamais l'identifiant du cookie). */
    public record SessionView(
            String id, String device, java.time.Instant lastActivity, java.time.Instant createdAt, boolean current) {}

    public enum Result {
        REVOKED,
        NOTHING_TO_DO,
        CURRENT
    }

    private final FindByIndexNameSessionRepository<? extends Session> sessions;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    // Clé propre à chaque démarrage : les identifiants opaques n'ont de sens que le temps d'un affichage.
    private final byte[] key = new byte[32];

    RevocationSessions(
            FindByIndexNameSessionRepository<? extends Session> sessions,
            ApplicationEventPublisher events,
            Clock clock) {
        this.sessions = sessions;
        this.events = events;
        this.clock = clock;
        new SecureRandom().nextBytes(key);
    }

    /** Supprime toutes les sessions de l'utilisateur. */
    public void revokeAll(UUID userId) {
        revokeExcept(userId, null);
    }

    /** Supprime les sessions de l'utilisateur sauf la session courante (si connue). */
    public void revokeExcept(UUID userId, String currentSessionId) {
        sessions.findByPrincipalName(userId.toString()).keySet().stream()
                .filter(id -> !id.equals(currentSessionId))
                .forEach(sessions::deleteById);
    }

    /** Sessions du seul compte demandé, la plus récente d'abord. */
    public List<SessionView> list(UUID userId, String currentSessionId) {
        return sessions.findByPrincipalName(userId.toString()).values().stream()
                .filter(s -> !s.isExpired())
                .sorted(Comparator.comparing((Session s) -> s.getLastAccessedTime())
                        .reversed())
                .map(s -> new SessionView(
                        opaque(s.getId()),
                        DeviceLabel.of(s.getAttribute(SessionOpening.DEVICE_ATTRIBUTE)),
                        s.getLastAccessedTime(),
                        s.getCreationTime(),
                        s.getId().equals(currentSessionId)))
                .toList();
    }

    /** Ferme une session du compte ; inconnue, déjà fermée ou d'autrui : rien (indiscernable). */
    @Transactional
    public Result revokeOne(UUID userId, String opaqueId, String currentSessionId) {
        Optional<String> found = sessions.findByPrincipalName(userId.toString()).keySet().stream()
                .filter(id -> opaque(id).equals(opaqueId))
                .findFirst();
        if (found.isEmpty()) {
            return Result.NOTHING_TO_DO;
        }
        if (found.get().equals(currentSessionId)) {
            return Result.CURRENT;
        }
        sessions.deleteById(found.get());
        journal(userId, "Une session a été fermée", "Une de ses sessions");
        return Result.REVOKED;
    }

    /** Ferme les autres sessions du compte (FR-006) et le consigne. */
    @Transactional
    public void revokeOthers(UUID userId, String currentSessionId) {
        revokeExcept(userId, currentSessionId);
        journal(userId, "Les autres sessions ont été fermées", "Toutes ses autres sessions");
    }

    private void journal(UUID userId, String label, String detail) {
        events.publishEvent(
                new ActivityPerformed(userId, "SESSIONS_REVOKED", "USER", userId.toString(), label, clock.instant())
                        .withDetail(detail));
    }

    private String opaque(String sessionId) {
        try {
            var mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            var digest = mac.doFinal(sessionId.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder()
                    .withoutPadding()
                    .encodeToString(digest)
                    .substring(0, 22);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
