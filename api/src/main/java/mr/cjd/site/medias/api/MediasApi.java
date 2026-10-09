package mr.cjd.site.medias.api;

import java.util.Collection;
import java.util.Set;
import java.util.UUID;
import mr.cjd.site.commun.Langue;

/** Ce que les modules de contenu utilisent du module {@code medias} (R-09, R-11). */
public interface MediasApi {

    /**
     * L'image publique d'un média, avec la description de la langue demandée.
     *
     * @throws IllegalArgumentException si le média n'existe pas
     */
    ImagePublique image(UUID mediaId, Langue langue);

    /**
     * Parmi ces médias, ceux dont la description française est vide (FR-009). Un contenu qui en référence au moins un
     * ne peut pas être publié. Les identifiants inconnus sont ignorés.
     */
    Set<UUID> sansDescriptionFr(Collection<UUID> mediaIds);
}
