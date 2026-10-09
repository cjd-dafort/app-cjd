package mr.cjd.site.medias.api;

import java.util.Collection;
import java.util.Optional;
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
     * Nom de l'emplacement d'un média ({@code ACCROCHE}, {@code ACTION}, {@code PORTRAIT}…), ou vide s'il n'existe pas.
     * Un contenu s'en sert pour refuser une photo prévue pour une autre place (format de recadrage différent).
     */
    Optional<String> emplacementDe(UUID mediaId);

    /**
     * Parmi ces médias, ceux dont la description française est vide (FR-009). Un contenu qui en référence au moins un
     * ne peut pas être publié. Les identifiants inconnus sont ignorés.
     */
    Set<UUID> sansDescriptionFr(Collection<UUID> mediaIds);
}
