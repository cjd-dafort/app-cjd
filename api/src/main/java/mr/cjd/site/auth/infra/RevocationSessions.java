package mr.cjd.site.auth.infra;

import java.util.UUID;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.session.Session;
import org.springframework.stereotype.Component;

/** Ferme les sessions d'un compte (désactivation, changement de mot de passe), R-01. */
@Component
public class RevocationSessions {

    private final FindByIndexNameSessionRepository<? extends Session> sessions;

    RevocationSessions(FindByIndexNameSessionRepository<? extends Session> sessions) {
        this.sessions = sessions;
    }

    /** Supprime toutes les sessions de l'utilisateur. */
    public void revoquerToutes(UUID utilisateurId) {
        revoquerSauf(utilisateurId, null);
    }

    /** Supprime les sessions de l'utilisateur sauf la session courante (si connue). */
    public void revoquerSauf(UUID utilisateurId, String sessionCouranteId) {
        sessions.findByPrincipalName(utilisateurId.toString()).keySet().stream()
                .filter(id -> !id.equals(sessionCouranteId))
                .forEach(sessions::deleteById);
    }
}
