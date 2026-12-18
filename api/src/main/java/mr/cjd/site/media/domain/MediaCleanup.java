package mr.cjd.site.media.domain;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.regex.Pattern;
import mr.cjd.site.media.api.MediaStorage;
import mr.cjd.site.media.infra.MediaRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Nettoyage nocturne (R-10, FR-016) : un média que plus aucun contenu n'utilise est supprimé, avec ses fichiers, après
 * 30 jours ; réutilisé avant l'échéance, son délai repart de zéro. Même passage : suppression des fichiers orphelins
 * (sans ligne en base) — <b>uniquement</b> sous les dossiers que gère ce module, jamais ailleurs (le logo de la SPEC 002
 * vit sous {@code logo/}). Une seule instance d'API en V1 : pas de verrou partagé (ShedLock viendra avec Kubernetes).
 */
@Component
public class MediaCleanup {

    private static final Logger AUDIT_LOG = LoggerFactory.getLogger(MediaCleanup.class);

    /** Clés gérées par ce module : {@code {aaaa}/{mm}/fichier} et {@code privateItem/{aaaa}/{mm}/fichier}. */
    private static final Pattern MANAGED_KEY = Pattern.compile("^(private/)?\\d{4}/\\d{2}/[^/]+$");

    /** Un fichier trop récent peut appartenir à un envoi encore en cours : on ne le balaie pas. */
    private static final Duration MIN_ORPHAN_AGE = Duration.ofDays(1);

    private final MediaRepository mediaRepository;
    private final MediaService service;
    private final MediaStorage storage;
    private final StorageKeys keys;
    private final Clock clock;
    private final Duration delay;
    private final TransactionTemplate transaction;

    MediaCleanup(
            MediaRepository mediaRepository,
            MediaService service,
            MediaStorage storage,
            StorageKeys keys,
            Clock clock,
            @Value("${cjd.media.delay-cleanup}") Duration delay,
            PlatformTransactionManager manager) {
        this.mediaRepository = mediaRepository;
        this.service = service;
        this.storage = storage;
        this.keys = keys;
        this.clock = clock;
        this.delay = delay;
        this.transaction = new TransactionTemplate(manager);
    }

    /** Chaque nuit à 03 h 30, après la sauvegarde de 03 h 00. */
    @Scheduled(cron = "0 30 3 * * *", zone = "Africa/Nouakchott")
    public void cleanEveryNight() {
        execute(clock.instant());
    }

    /**
     * Un passage complet à l'instant donné (testable sans toucher à l'horloge). Chaque média a sa propre transaction :
     * l'échec de l'un n'annule ni ne bloque les autres.
     */
    public void execute(Instant now) {
        for (var id : mediaRepository.findAll().stream().map(Media::getId).toList()) {
            try {
                transaction.executeWithoutResult(status -> process(id, now));
            } catch (RuntimeException e) {
                AUDIT_LOG.error("Nettoyage du média {} impossible, repris la nuit suivante", id, e);
            }
        }
        sweepOrphans(now);
    }

    private void process(java.util.UUID id, Instant now) {
        var media = mediaRepository.findById(id).orElse(null);
        if (media == null) {
            return;
        }
        if (!service.usagesDe(media.getId()).isEmpty()) {
            media.markUsed(); // réutilisé avant l'échéance : le délai est annulé
        } else if (media.getUnusedSince() == null) {
            media.markUnused(now);
        } else if (!media.getUnusedSince().plus(delay).isAfter(now)) {
            service.deletePermanently(media, null, "media.cleaned");
        }
    }

    private void sweepOrphans(Instant now) {
        var known = new HashSet<String>();
        for (var media : mediaRepository.findAll()) {
            if (media.getOriginalKey() != null) {
                known.add(media.getOriginalKey());
            }
            if (!media.isSvg()) {
                known.add(keys.preview(media.getId(), media.getCreatedAt()));
            }
            known.addAll(media.allVariantKeys()); // versions principales et « mise en avant » (SPEC 003.1)
        }
        for (var file : storage.list("")) {
            if (!MANAGED_KEY.matcher(file.key()).matches() || known.contains(file.key())) {
                continue; // hors de notre périmètre (ex. logo/…), ou fichier légitime
            }
            if (file.updatedAt().plus(MIN_ORPHAN_AGE).isAfter(now)) {
                continue;
            }
            try {
                storage.delete(file.key());
                AUDIT_LOG.info("Fichier orphelin supprimé : {}", file.key());
            } catch (RuntimeException e) {
                AUDIT_LOG.warn("Fichier orphelin non supprimé : {}", file.key(), e);
            }
        }
    }
}
