package mr.cjd.site.auth.domain;

import java.util.Optional;
import java.util.UUID;
import mr.cjd.site.auth.infra.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Lecture de l'utilisateur de la session courante. */
@Service
public class ProfileService {

    private final UserRepository users;

    ProfileService(UserRepository users) {
        this.users = users;
    }

    /** Vide si le compte n'existe plus ou n'est plus actif (la session n'est alors plus valable). */
    @Transactional(readOnly = true)
    public Optional<User> active(UUID id) {
        return users.findById(id).filter(User::isActive);
    }
}
