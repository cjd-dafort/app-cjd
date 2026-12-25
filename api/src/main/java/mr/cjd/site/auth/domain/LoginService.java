package mr.cjd.site.auth.domain;

import java.time.Clock;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import mr.cjd.site.auth.infra.AttemptLimiter;
import mr.cjd.site.auth.infra.RevocationSessions;
import mr.cjd.site.auth.infra.UserRepository;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/** Connexion par e-mail et mot de passe (US2) et changement de mot de passe. */
@Service
public class LoginService {

    static final String CREDENTIALS_MESSAGE = "E-mail ou mot de passe incorrect";
    private static final long HASHING_WAIT_SECONDS = 2;

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final AttemptLimiter limiter;
    private final RevocationSessions revocation;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final TransactionTemplate transaction;
    /** Plafonne les hachages Argon2 simultanés (mémoire et temps de calcul) : au-delà, on répond 429. */
    private final Semaphore hashes;
    /** Hash d'un mot de passe inventé : on le vérifie quand le compte n'existe pas, pour un temps de réponse comparable. */
    private final String dummyHash;

    LoginService(
            UserRepository users,
            PasswordEncoder encoder,
            AttemptLimiter limiter,
            RevocationSessions revocation,
            ApplicationEventPublisher events,
            Clock clock,
            PlatformTransactionManager transactionManager,
            @Value("${cjd.auth.hashes-concurrent}") int concurrentHashes) {
        this.users = users;
        this.encoder = encoder;
        this.limiter = limiter;
        this.revocation = revocation;
        this.events = events;
        this.clock = clock;
        this.transaction = new TransactionTemplate(transactionManager);
        this.hashes = new Semaphore(concurrentHashes);
        this.dummyHash = encoder.encode("mot-de-passe-factice-" + UUID.randomUUID());
    }

    /**
     * Pas de transaction autour du hachage : une connexion à la base ne reste pas bloquée pendant le calcul Argon2.
     *
     * @param device appareil lisible (« Chrome · Android »), vide s'il n'est pas reconnu ; jamais l'en-tête brut
     * @throws ApiError 429 si la limite d'essais est atteinte (adresse ou IP) ou si le serveur est occupé, 401
     *     « E-mail ou mot de passe incorrect » sinon : le message ne dit jamais lequel des deux est faux (US2.2, FR-003)
     */
    public User connect(String emailEntered, String password, String ip, String device) {
        var email = User.normalize(emailEntered);
        limiter.reserveLoginAttempt(email, ip); // avant le hachage : pas de course entre requêtes simultanées

        var user = users.findByEmail(email).filter(User::isActive);
        var hash = user.map(User::getPasswordHash).orElse(null);
        boolean valid;
        try {
            if (!hashes.tryAcquire(HASHING_WAIT_SECONDS, TimeUnit.SECONDS)) {
                limiter.cancelLoginAttempt(email, ip);
                throw ApiError.tooManyRequests(5);
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            limiter.cancelLoginAttempt(email, ip);
            throw ApiError.tooManyRequests(5);
        }
        try {
            valid = encoder.matches(password, hash != null ? hash : dummyHash) && hash != null;
        } finally {
            hashes.release();
        }
        if (!valid) {
            // La tentative réservée reste décomptée : c'est un échec.
            throw new ApiError(HttpStatus.UNAUTHORIZED, "Identifiants incorrects", CREDENTIALS_MESSAGE);
        }
        limiter.refundLoginAttempt(email, ip);

        var connected = user.orElseThrow();
        var now = clock.instant();
        transaction.executeWithoutResult(status -> {
            users.saveActivity(connected.getId(), now);
            events.publishEvent(new ActivityPerformed(
                            connected.getId(),
                            "LOGIN",
                            "USER",
                            connected.getId().toString(),
                            "Connexion par mot de passe",
                            now)
                    .withDetail(loginDetail("Mot de passe", device)));
        });
        return connected;
    }

    /**
     * Définit ou change le mot de passe de l'utilisateur connecté. Ses autres sessions sont fermées (US4.2) : si le
     * mot de passe avait été compromis, un appareil déjà connecté ne garde pas l'accès. La session courante reste
     * ouverte.
     */
    @Transactional
    public void changePassword(UUID userId, String newPassword, String currentSessionId, boolean viaResetLink) {
        var now = clock.instant();
        var user = users.findById(userId)
                .filter(User::isActive)
                .orElseThrow(() -> new ApiError(HttpStatus.UNAUTHORIZED, "Non connecté", "Connexion requise."));
        user.definePassword(encoder.encode(newPassword), now);
        events.publishEvent(new ActivityPerformed(
                        user.getId(),
                        "PASSWORD_CHANGED",
                        "USER",
                        user.getId().toString(),
                        viaResetLink ? "Réinitialisation du mot de passe" : "Changement de mot de passe",
                        now)
                .withDetail(viaResetLink ? "Après « Mot de passe oublié »" : "Depuis « Mon compte »"));
        revocation.revokeExcept(userId, currentSessionId);
    }

    /** « Mot de passe · Chrome · Android » (SPEC 011.1, FR-010) ; ni adresse IP ni en-tête. */
    static String loginDetail(String method, String device) {
        return device == null || device.isBlank() ? method : method + " · " + device;
    }
}
