package mr.cjd.site.auth.api;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;

/**
 * Noms d'affichage des utilisateurs, pour les écrans qui montrent « modifié par ». Jamais l'adresse e-mail. Les
 * identifiants inconnus sont absents du résultat.
 */
public interface UserNames {

    Map<UUID, String> names(Collection<UUID> ids);

    /** Code du rôle (ADMIN, TREASURER, EDITOR), affiché à côté du nom de l'auteur (SPEC 013.8). */
    Map<UUID, String> roles(Collection<UUID> ids);
}
