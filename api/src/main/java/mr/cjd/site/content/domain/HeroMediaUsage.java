package mr.cjd.site.content.domain;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.content.infra.HeroRepository;
import mr.cjd.site.media.api.MediaUsageProvider;
import mr.cjd.site.media.api.UsageMedia;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Dit au module {@code media} si la photo d'un média est celle de l'accroche (R-10). La photo de la version publiée
 * <b>et</b> celle du brouillon comptent : sans cela, le nettoyage supprimerait au bout de 30 jours une photo en ligne
 * ou en préparation (SPEC 003, FR-011 et FR-016).
 */
@Component
class HeroMediaUsage implements MediaUsageProvider {

    static final String LABEL = "Accroche de la page d'accueil";

    private final HeroRepository hero;

    HeroMediaUsage(HeroRepository hero) {
        this.hero = hero;
    }

    @Override
    @Transactional(readOnly = true)
    public List<UsageMedia> usagesDe(UUID mediaId) {
        var content = hero.readUnique();
        boolean used = mediaId.equals(content.contentPublished().photoId())
                || mediaId.equals(content.workingVersion().photoId());
        return used ? List.of(new UsageMedia("HERO", String.valueOf(HeroRepository.ID), LABEL)) : List.of();
    }
}
