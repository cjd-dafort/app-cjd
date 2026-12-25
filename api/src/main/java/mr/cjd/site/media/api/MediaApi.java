package mr.cjd.site.media.api;

import java.util.Collection;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import mr.cjd.site.common.Language;

/** Ce que les modules de contenu utilisent du module {@code media} (R-09, R-11). */
public interface MediaApi {

    /**
     * L'image publique d'un média, avec la description de la langue demandée.
     *
     * @throws IllegalArgumentException si le média n'existe pas
     */
    PublicImage image(UUID mediaId, Language language);

    /**
     * L'image « mise en avant » (16:9) d'une photo d'action, avec la description de la langue demandée (SPEC 003.1).
     * Vide si le média n'existe pas ou n'a pas de versions « mise en avant » (autre emplacement, SVG).
     */
    Optional<PublicImage> featuredImage(UUID mediaId, Language language);

    /**
     * Nom de l'emplacement d'un média ({@code HERO}, {@code ACTION}, {@code PORTRAIT}…), ou vide s'il n'existe pas.
     * Un contenu s'en sert pour refuser une photo prévue pour une autre place (format de recadrage différent).
     */
    Optional<String> slotOf(UUID mediaId);

    /**
     * Parmi ces médias, ceux dont la description française est vide (FR-009). Un contenu qui en référence au moins un
     * ne peut pas être publié. Les identifiants inconnus sont ignorés.
     */
    Set<UUID> withoutFrDescription(Collection<UUID> mediaIds);

    /**
     * L'image de partage 1200 × 630 d'un média de couverture d'actualité ; à défaut (média antérieur, autre
     * emplacement) le plus grand JPEG. Vide si le média n'existe pas ou n'a pas de JPEG (SVG).
     */
    Optional<ShareImage> shareImage(UUID mediaId);

    /**
     * Contenu du plus grand JPEG d'un média, à placer dans un document imprimé (SPEC 015.1). Vide si le média n'existe
     * pas, n'a pas de JPEG (SVG) ou si son fichier est illisible.
     */
    Optional<byte[]> printImage(UUID mediaId);

    /**
     * SPEC 025 : importe une photo de démonstration ({@code slot} : {@code HERO}, {@code ACTION}, {@code NEWS},
     * {@code PORTRAIT}, {@code PARTNER_LOGO}) avec le traitement d'un envoi du backoffice et ses descriptions FR/AR ;
     * renvoie son identifiant. Réservée au module demo : refusée si {@code cjd.demo.mode} est faux. Doit être appelée dans une transaction : annulée, elle ne laisse aucun fichier.
     */
    UUID importDemo(byte[] content, String originalName, String slot, String altFr, String altAr, UUID author);
}
