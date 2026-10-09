package mr.cjd.site.contenus.domaine;

import java.util.List;
import java.util.UUID;
import mr.cjd.site.contenus.infra.AccrocheRepository;
import mr.cjd.site.medias.api.FournisseurUsageMedias;
import mr.cjd.site.medias.api.UsageMedia;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Dit au module {@code medias} si la photo d'un média est celle de l'accroche (R-10). La photo de la version publiée
 * <b>et</b> celle du brouillon comptent : sans cela, le nettoyage supprimerait au bout de 30 jours une photo en ligne
 * ou en préparation (SPEC 003, FR-011 et FR-016).
 */
@Component
class AccrocheMediaUsage implements FournisseurUsageMedias {

    static final String LIBELLE = "Accroche de la page d'accueil";

    private final AccrocheRepository accroche;

    AccrocheMediaUsage(AccrocheRepository accroche) {
        this.accroche = accroche;
    }

    @Override
    @Transactional(readOnly = true)
    public List<UsageMedia> usagesDe(UUID mediaId) {
        var contenu = accroche.lireUnique();
        boolean utilise = mediaId.equals(contenu.contenuPublie().photoId())
                || mediaId.equals(contenu.versionDeTravail().photoId());
        return utilise
                ? List.of(new UsageMedia("ACCROCHE", String.valueOf(AccrocheRepository.ID), LIBELLE))
                : List.of();
    }
}
