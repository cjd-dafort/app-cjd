package mr.cjd.site.auth.api;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;

/**
 * Noms d'affichage des utilisateurs, pour les écrans qui montrent « modifié par ». Jamais l'adresse e-mail. Les
 * identifiants inconnus sont absents du résultat.
 */
public interface NomsUtilisateurs {

    Map<UUID, String> noms(Collection<UUID> ids);
}
