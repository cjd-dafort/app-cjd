package mr.cjd.site.auth.api;

import java.io.Serializable;
import java.security.Principal;
import java.util.UUID;

/**
 * Utilisateur connecté, tel que le voient les autres modules (ADR-0001). C'est aussi le principal stocké dans la
 * session : {@link #getName()} (l'identifiant) sert d'index pour retrouver et fermer toutes les sessions d'un compte.
 */
public record UtilisateurActuel(UUID id, boolean administrateur) implements Principal, Serializable {

    @Override
    public String getName() {
        return id.toString();
    }
}
