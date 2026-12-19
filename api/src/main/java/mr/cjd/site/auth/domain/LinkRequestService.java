package mr.cjd.site.auth.domain;

import java.time.Clock;
import java.time.Duration;
import mr.cjd.site.auth.infra.AttemptLimiter;
import mr.cjd.site.auth.infra.LoginTokenRepository;
import mr.cjd.site.auth.infra.TokenGenerator;
import mr.cjd.site.auth.infra.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Demande de lien magique (US1) ou de réinitialisation du mot de passe (US2). Le résultat est identique que l'adresse corresponde ou non à un compte actif
 * (FR-003) : l'appelant ne peut pas distinguer les deux cas.
 */
@Service
public class LinkRequestService {

    private final UserRepository users;
    private final LoginTokenRepository tokens;
    private final TokenGenerator generator;
    private final AttemptLimiter limiter;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final Duration linkDuration;

    LinkRequestService(
            UserRepository users,
            LoginTokenRepository tokens,
            TokenGenerator generator,
            AttemptLimiter limiter,
            ApplicationEventPublisher events,
            Clock clock,
            @Value("${cjd.auth.duration-link-login}") Duration linkDuration) {
        this.users = users;
        this.tokens = tokens;
        this.generator = generator;
        this.limiter = limiter;
        this.events = events;
        this.clock = clock;
        this.linkDuration = linkDuration;
    }

    @Transactional
    public void request(String emailEntered, LinkReason reason, String ip) {
        var email = User.normalize(emailEntered);
        // 429 par IP toujours. Par adresse : 429 pour une connexion, mais réponse neutre sans e-mail pour une
        // réinitialisation (SPEC 001.1, FR-005) : le refus ne révèle rien sur l'existence du compte.
        var withinAddressLimit = limiter.consumeLinkRequest(email, ip, reason == LinkReason.PASSWORD_RESET);
        if (!withinAddressLimit) {
            return;
        }
        var type = reason.typeToken();
        users.findByEmail(email).filter(User::isActive).ifPresent(user -> {
            var now = clock.instant();
            // Seul le dernier lien demandé est valable.
            tokens.deleteNonUsed(user.getId(), type);
            var token = generator.generate();
            tokens.save(new LoginToken(user.getId(), generator.hash(token), type, now.plus(linkDuration), now));
            events.publishEvent(new LinkToSend(user.getEmail(), user.getName(), type, token));
        });
    }
}
