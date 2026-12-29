package mr.cjd.site.media.domain;

import java.time.Clock;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.media.infra.MediaRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Met les médias existants au format de leur emplacement, au démarrage de l'API (research R-05 de la SPEC 003.1, R-03 de
 * la SPEC 032) : photos dont les versions ne sont plus au format (bannière en 27:20, cartes en 12:7), ou photo d'action
 * sans versions « mise en avant ». La zone enregistrée est réduite au nouveau format, centrée.
 *
 * <p>Idempotent : un second passage ne trouve plus rien. Chaque média a sa propre transaction ; un échec (original
 * manquant, image illisible) est journalisé et n'empêche ni les autres médias ni le démarrage. L'original n'est jamais
 * réécrit. Aucune entrée de journal d'activité : ce n'est pas un geste d'utilisateur.
 */
@Component
class MediaFormatUpgrade implements ApplicationRunner {

    private static final Logger LOG = LoggerFactory.getLogger(MediaFormatUpgrade.class);

    private final MediaRepository mediaRepository;
    private final MediaService mediaService;
    private final TransactionTemplate transaction;
    private final Clock clock;

    MediaFormatUpgrade(
            MediaRepository mediaRepository,
            MediaService mediaService,
            PlatformTransactionManager transactions,
            Clock clock) {
        this.mediaRepository = mediaRepository;
        this.mediaService = mediaService;
        this.transaction = new TransactionTemplate(transactions);
        this.clock = clock;
    }

    @Override
    public void run(ApplicationArguments args) {
        upgrade();
    }

    /** Traite les médias à reprendre ; renvoie le nombre de médias mis au nouveau format. */
    int upgrade() {
        List<UUID> found = transaction.execute(
                status -> mediaRepository.findBySlotIn(List.of(Slot.HERO, Slot.ACTION, Slot.NEWS)).stream()
                        .filter(MediaFormatUpgrade::needsUpgrade)
                        .map(Media::getId)
                        .toList());
        var pending = found == null ? List.<UUID>of() : found;
        int done = 0;
        for (var id : pending) {
            try {
                transaction.executeWithoutResult(status -> {
                    var media = mediaService.read(id);
                    mediaService.applyCrop(
                            media,
                            fitted(media),
                            media.getFeaturedCrop(),
                            // updated_by est NOT NULL (V003) : on garde le dernier auteur ; le journal d'activité n'est
                            // pas alimenté par cette reprise technique.
                            media.getUpdatedBy(),
                            clock.instant());
                    mediaRepository.saveAndFlush(media);
                });
                done++;
            } catch (RuntimeException e) {
                LOG.warn("Média {} non mis au nouveau format (sera repris au prochain démarrage)", id, e);
            }
        }
        if (!pending.isEmpty()) {
            LOG.info("Médias mis au nouveau format (SPEC 032) : {} sur {}", done, pending.size());
        }
        return done;
    }

    /** Zone enregistrée ramenée au format de l'emplacement, centrée ; {@code null} = recadrage centré par défaut. */
    private static Crop fitted(Media media) {
        var zone = media.getCrop();
        var ratio = media.getSlot().ratio();
        return zone == null || ratio.matches(zone.w(), zone.h()) ? zone : Crop.centerWithin(ratio, zone);
    }

    static boolean needsUpgrade(Media media) {
        var slot = media.getSlot();
        if (media.isSvg()
                || media.getOriginalKey() == null
                || (slot != Slot.HERO && slot != Slot.ACTION && slot != Slot.NEWS)) {
            return false;
        }
        boolean outdated = media.getVariants().stream()
                .filter(v -> v.format().equals("jpg"))
                .max(java.util.Comparator.comparingInt(MediaVariant::width))
                .map(v -> !slot.ratio().matches(v.width(), v.height()))
                .orElse(false);
        return outdated || (slot == Slot.ACTION && media.getFeaturedVariants().isEmpty());
    }
}
