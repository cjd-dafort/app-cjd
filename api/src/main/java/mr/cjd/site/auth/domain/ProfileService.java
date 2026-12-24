package mr.cjd.site.auth.domain;

import java.time.Clock;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.auth.infra.UserRepository;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Lecture de l'utilisateur de la session courante. */
@Service
public class ProfileService {

    private static final int NAME_MAX = 100;

    private final UserRepository users;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    ProfileService(UserRepository users, ApplicationEventPublisher events, Clock clock) {
        this.users = users;
        this.events = events;
        this.clock = clock;
    }

    /** Renomme son propre compte (FR-004) ; le journal garde l'ancien et le nouveau nom, les anciennes entrées restent. */
    @Transactional
    public User rename(UUID id, String name) {
        var stripped = name == null ? "" : name.strip();
        if (stripped.isEmpty() || stripped.length() > NAME_MAX) {
            throw new ApiError(
                    HttpStatus.BAD_REQUEST,
                    "Nom invalide",
                    "Le nom doit contenir de 1 à 100 caractères.",
                    null,
                    List.of(new ApiError.FieldError("name", "Le nom doit contenir de 1 à 100 caractères.")));
        }
        var now = clock.instant();
        var user = users.findById(id)
                .filter(User::isActive)
                .orElseThrow(() -> new ApiError(HttpStatus.UNAUTHORIZED, "Non connecté", "Connexion requise."));
        var oldName = user.getName();
        user.rename(stripped, now);
        events.publishEvent(new ActivityPerformed(
                        id,
                        "ACCOUNT_RENAMED",
                        "USER",
                        id.toString(),
                        "Nom modifié : « " + oldName + " » devient « " + stripped + " »",
                        now)
                .withDetail("Nom")
                .withChanges(
                        ActivityChange.collect().value(null, oldName, stripped).list()));
        return user;
    }

    /** Vide si le compte n'existe plus ou n'est plus actif (la session n'est alors plus valable). */
    @Transactional(readOnly = true)
    public Optional<User> active(UUID id) {
        return users.findById(id).filter(User::isActive);
    }
}
