package mr.cjd.site.auth.domain;

import java.time.Clock;
import mr.cjd.site.auth.infra.AttemptLimiter;
import mr.cjd.site.auth.infra.LoginTokenRepository;
import mr.cjd.site.auth.infra.TokenGenerator;
import mr.cjd.site.auth.infra.UserRepository;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Consommation d'un lien reçu par e-mail : usage unique, ouverture de session faite par l'appelant. */
@Service
public class LinkConsumptionService {

    /** Où envoyer la personne une fois connectée. */
    public enum Destination {
        DASHBOARD,
        PASSWORD
    }

    public record LinkConsumed(User user, Destination destination) {}

    private final UserRepository users;
    private final LoginTokenRepository tokens;
    private final TokenGenerator generator;
    private final AttemptLimiter limiter;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    LinkConsumptionService(
            UserRepository users,
            LoginTokenRepository tokens,
            TokenGenerator generator,
            AttemptLimiter limiter,
            ApplicationEventPublisher events,
            Clock clock) {
        this.users = users;
        this.tokens = tokens;
        this.generator = generator;
        this.limiter = limiter;
        this.events = events;
        this.clock = clock;
    }

    /** @throws ApiError 410 si le lien est inconnu, déjà utilisé, expiré ou remplacé */
    @Transactional
    public LinkConsumed consume(String receivedToken, String ip, String device) {
        limiter.consumeLinkOpening(ip);
        var now = clock.instant();
        var token = tokens.findByTokenHash(generator.hash(receivedToken)).orElseThrow(ApiError::invalidLink);
        if (tokens.markUsed(token.getId(), now) == 0) {
            throw ApiError.invalidLink(); // déjà utilisé, expiré, ou course perdue contre un autre appel
        }
        var user = users.findById(token.getUserId()).orElseThrow(ApiError::invalidLink);
        var expectedStatus = token.getType() == TokenType.INVITATION ? UserStatus.INVITED : UserStatus.ACTIVE;
        if (user.getStatus() != expectedStatus) {
            throw ApiError.invalidLink(); // compte désactivé ou statut incompatible depuis la demande
        }
        if (user.getStatus() == UserStatus.INVITED) {
            user.activate(now);
        }
        user.saveActivity(now);
        events.publishEvent(new ActivityPerformed(
                        user.getId(), "LOGIN", "USER", user.getId().toString(), "Connexion par lien", now)
                .withDetail(LoginService.loginDetail("Lien e-mail", device)));
        // Après un lien de réinitialisation, on mène la personne droit au formulaire de changement de mot de passe.
        var destination = token.getType() == TokenType.PASSWORD_RESET ? Destination.PASSWORD : Destination.DASHBOARD;
        return new LinkConsumed(user, destination);
    }
}
