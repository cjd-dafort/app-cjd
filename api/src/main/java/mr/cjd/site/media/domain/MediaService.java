package mr.cjd.site.media.domain;

import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import mr.cjd.site.auth.api.CurrentUser;
import mr.cjd.site.auth.api.UserNames;
import mr.cjd.site.common.ActivityChange;
import mr.cjd.site.common.ActivityPerformed;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.media.api.MediaStorage;
import mr.cjd.site.media.api.MediaUsageProvider;
import mr.cjd.site.media.api.UsageMedia;
import mr.cjd.site.media.infra.FileCheck;
import mr.cjd.site.media.infra.ImageProcessing;
import mr.cjd.site.media.infra.MediaRepository;
import mr.cjd.site.media.infra.SvgSanitizer;
import mr.cjd.site.media.infra.UploadLimiter;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Envoi, lecture, modification et suppression des médias (SPEC 003). */
@Service
public class MediaService {

    private static final Logger AUDIT_LOG = LoggerFactory.getLogger(MediaService.class);

    private final MediaRepository mediaRepository;
    private final MediaStorage storage;
    private final FileCheck check;
    private final ImageProcessing processing;
    private final SvgSanitizer sanitizer;
    private final UploadLimiter limit;
    private final StorageKeys keys;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final UserNames names;
    private final ObjectProvider<MediaUsageProvider> providers;

    MediaService(
            MediaRepository mediaRepository,
            MediaStorage storage,
            FileCheck check,
            ImageProcessing processing,
            SvgSanitizer sanitizer,
            UploadLimiter limit,
            StorageKeys keys,
            ApplicationEventPublisher events,
            Clock clock,
            UserNames names,
            ObjectProvider<MediaUsageProvider> providers) {
        this.mediaRepository = mediaRepository;
        this.storage = storage;
        this.check = check;
        this.processing = processing;
        this.sanitizer = sanitizer;
        this.limit = limit;
        this.keys = keys;
        this.events = events;
        this.clock = clock;
        this.names = names;
        this.providers = providers;
    }

    /**
     * Reçoit un fichier : limite d'envois, contrôle du type et des dimensions, traitement, écriture de l'original
     * (privé) puis des versions, enregistrement, journal. Si un fichier ne peut pas être écrit, ceux déjà écrits sont
     * supprimés et l'insertion est annulée : aucun fichier orphelin.
     */
    @Transactional
    public Media send(FileReader reader, String originalName, Slot slot, CurrentUser actor) {
        if (slot.reservedToAdmins() && !actor.admin()) {
            throw MediaErrors.accessReservedToAdmins();
        }
        limit.reserve(actor.id());
        // Le permis est pris AVANT de lire le fichier : des envois en attente ne retiennent pas 15 Mo chacun en
        // mémoire.
        return processing.exclusive(() -> sendUnderPermit(reader, originalName, slot, actor));
    }

    /**
     * SPEC 025 : importe une photo de démonstration avec le même traitement qu'un envoi (contrôles, versions, original
     * privé), sans limite d'envois ni contrôle de rôle, puis pose ses descriptions. Appelée dans la transaction du
     * chargement de démonstration : si elle est annulée, les fichiers écrits sont supprimés.
     */
    @Transactional
    public Media importDemo(byte[] bytes, String originalName, Slot slot, String altFr, String altAr, UUID author) {
        var actor = new CurrentUser(author, true);
        var media = processing.exclusive(() -> sendUnderPermit(() -> bytes, originalName, slot, actor));
        media.describe(altFr, altAr, author, clock.instant());
        mediaRepository.saveAndFlush(media);
        var written = new ArrayList<String>();
        if (media.getOriginalKey() != null) {
            written.add(media.getOriginalKey());
            written.add(keys.preview(media.getId(), media.getCreatedAt()));
        }
        written.addAll(media.allVariantKeys());
        org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(
                new org.springframework.transaction.support.TransactionSynchronization() {
                    @Override
                    public void afterCompletion(int status) {
                        if (status != STATUS_COMMITTED) {
                            deleteFiles(written);
                        }
                    }
                });
        return media;
    }

    private Media sendUnderPermit(FileReader reader, String originalName, Slot slot, CurrentUser actor) {
        byte[] bytes;
        try {
            bytes = reader.read();
        } catch (java.io.IOException e) {
            throw new ApiError(HttpStatus.UNPROCESSABLE_CONTENT, "Fichier illisible", "Le fichier n'a pas pu être lu.");
        }
        var verified = check.check(bytes);
        if (verified.type() == FileType.SVG) {
            if (!slot.acceptedSvg()) {
                throw MediaErrors.svgReservedToLogos();
            }
            return sendSvg(bytes, originalName, slot, actor);
        }
        var processed = processing.process(bytes, verified.type(), slot);

        var now = clock.instant();
        var media = Media.create(
                sanitizeName(originalName),
                verified.type().typeMime(),
                slot,
                processed.width(),
                processed.height(),
                bytes.length,
                null,
                List.of(),
                actor.id(),
                now);
        mediaRepository.saveAndFlush(media); // l'identifiant (UUID v7) n'existe qu'après l'insertion

        var written = new ArrayList<String>();
        try {
            var originalKey = keys.original(media.getId(), now, processed.extensionOriginal());
            storage.save(originalKey, new java.io.ByteArrayInputStream(processed.original()), typeOriginal(processed));
            written.add(originalKey);
            var previewKey = keys.preview(media.getId(), now);
            storage.save(previewKey, new java.io.ByteArrayInputStream(processed.preview()), "image/jpeg");
            written.add(previewKey);
            var variants = new ArrayList<MediaVariant>();
            for (var v : processed.variants()) {
                var key = keys.version(media.getId(), now, 1, v.width(), v.format());
                storage.save(key, new java.io.ByteArrayInputStream(v.bytes()), typeVersion(v.format()));
                written.add(key);
                variants.add(new MediaVariant(v.width(), v.height(), v.format(), key, v.bytes().length));
            }
            var featured = new ArrayList<MediaVariant>();
            for (var v : processed.featuredVariants()) {
                var key = keys.featuredVersion(media.getId(), now, 1, v.width(), v.format());
                storage.save(key, new java.io.ByteArrayInputStream(v.bytes()), typeVersion(v.format()));
                written.add(key);
                featured.add(new MediaVariant(v.width(), v.height(), v.format(), key, v.bytes().length));
            }
            media.attachFiles(originalKey, variants, featured);
        } catch (RuntimeException e) {
            deleteFiles(written);
            throw e;
        }
        events.publishEvent(new ActivityPerformed(
                        actor.id(),
                        "media.uploaded",
                        "MEDIA",
                        media.getId().toString(),
                        media.getOriginalName() + " (" + slot.name() + ")",
                        now)
                .withDetail(media.getOriginalName()));
        return media;
    }

    /**
     * Modifie les descriptions (et, à la story 3, le recadrage) d'un média. La version envoyée doit être celle du média :
     * sinon quelqu'un d'autre l'a modifié entre-temps (409 avec son nom et l'heure).
     */
    @Transactional
    public Media update(UUID id, MediaModification modification, CurrentUser actor) {
        var media = read(id);
        requireRightsOn(media, actor);
        if (media.getVersion() != modification.version()) {
            throw conflict(media);
        }
        if ((modification.withCrop() || modification.withFeaturedCrop()) && media.isSvg()) {
            var field = modification.withCrop() ? "crop" : "featuredCrop";
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Recadrage impossible",
                    "Un logo vectoriel (SVG) ne se recadre pas.",
                    null,
                    List.of(new ApiError.FieldError(field, "Un logo vectoriel (SVG) ne se recadre pas.")));
        }
        if (modification.withCrop() && modification.crop() != null) {
            modification.crop().validate(media.getSlot(), media.getWidth(), media.getHeight());
        }
        if (modification.withFeaturedCrop()) {
            var featuredRatio = media.getSlot()
                    .featuredRatio()
                    .orElseThrow(() -> new ApiError(
                            HttpStatus.UNPROCESSABLE_CONTENT,
                            "Recadrage invalide",
                            "Seule la photo d'une action a un cadrage de mise en avant.",
                            null,
                            List.of(new ApiError.FieldError(
                                    "featuredCrop", "Seule la photo d'une action a un cadrage de mise en avant."))));
            if (modification.featuredCrop() != null) {
                modification
                        .featuredCrop()
                        .validate(featuredRatio, "featuredCrop", media.getWidth(), media.getHeight());
            }
        }
        var errors = new ArrayList<ApiError.FieldError>();
        var altFr = modification.withAltFr() ? normalize(modification.altFr(), "altFr", errors) : media.getAltFr();
        var altAr = modification.withAltAr() ? normalize(modification.altAr(), "altAr", errors) : media.getAltAr();
        if (!errors.isEmpty()) {
            throw new ApiError(
                    HttpStatus.UNPROCESSABLE_CONTENT,
                    "Description invalide",
                    errors.get(0).message(),
                    null,
                    errors);
        }
        var now = clock.instant();
        boolean describes = !java.util.Objects.equals(altFr, media.getAltFr())
                || !java.util.Objects.equals(altAr, media.getAltAr());
        var descriptions = ActivityChange.collect()
                .masked("description (français)", media.getAltFr(), altFr)
                .masked("description (arabe)", media.getAltAr(), altAr)
                .list();
        if (describes) {
            media.describe(altFr, altAr, actor.id(), now);
        }
        var zone = modification.withCrop() ? modification.crop() : media.getCrop();
        var featuredZone = modification.withFeaturedCrop() ? modification.featuredCrop() : media.getFeaturedCrop();
        boolean cropped = !java.util.Objects.equals(zone, media.getCrop())
                || !java.util.Objects.equals(featuredZone, media.getFeaturedCrop());
        if (cropped) {
            limit.reserve(actor.id()); // un recadrage décode l'original : même limite que l'envoi
            applyCrop(media, zone, featuredZone, actor.id(), now);
        }
        try {
            mediaRepository.saveAndFlush(media);
        } catch (org.springframework.orm.ObjectOptimisticLockingFailureException e) {
            throw conflict(read(id));
        }
        if (cropped) {
            events.publishEvent(new ActivityPerformed(
                            actor.id(),
                            "media.cropped",
                            "MEDIA",
                            media.getId().toString(),
                            media.getOriginalName() + " : recadrage",
                            now)
                    .withDetail(media.getOriginalName()));
        }
        if (describes) {
            events.publishEvent(new ActivityPerformed(
                            actor.id(),
                            "media.described",
                            "MEDIA",
                            media.getId().toString(),
                            media.getOriginalName() + " : descriptions",
                            now)
                    .withDetail(media.getOriginalName())
                    .withChanges(descriptions));
        }
        return media;
    }

    /**
     * Refabrique les versions d'un nouveau recadrage <b>depuis l'original</b> (jamais depuis une ancienne version),
     * sous des noms de révision suivante : un nom de fichier ne désigne jamais deux contenus (FR-007). Les anciennes
     * versions ne sont supprimées qu'une fois la transaction validée ; si elle est annulée, ce sont les nouvelles.
     */
    public void applyCrop(Media media, Crop zone, Crop featuredZone, UUID author, java.time.Instant now) {
        byte[] original;
        try (var stream = storage.read(media.getOriginalKey())) {
            original = stream.readAllBytes();
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
        var zoneEffective = zone != null ? zone : Crop.center(media.getSlot(), media.getWidth(), media.getHeight());
        var generated = processing.regenerateAll(original, zoneEffective, featuredZone, media.getSlot());
        int revision = media.getRevision() + 1;
        var old = media.allVariantKeys();
        var fresh = new ArrayList<MediaVariant>();
        var freshFeatured = new ArrayList<MediaVariant>();
        var written = new ArrayList<String>();
        try {
            for (var v : generated.variants()) {
                var key = keys.version(media.getId(), media.getCreatedAt(), revision, v.width(), v.format());
                storage.save(key, new java.io.ByteArrayInputStream(v.bytes()), typeVersion(v.format()));
                written.add(key);
                fresh.add(new MediaVariant(v.width(), v.height(), v.format(), key, v.bytes().length));
            }
            for (var v : generated.featuredVariants()) {
                var key = keys.featuredVersion(media.getId(), media.getCreatedAt(), revision, v.width(), v.format());
                storage.save(key, new java.io.ByteArrayInputStream(v.bytes()), typeVersion(v.format()));
                written.add(key);
                freshFeatured.add(new MediaVariant(v.width(), v.height(), v.format(), key, v.bytes().length));
            }
        } catch (RuntimeException e) {
            deleteFiles(written);
            throw e;
        }
        media.crop(zone, featuredZone, fresh, freshFeatured, author, now);
        org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(
                new org.springframework.transaction.support.TransactionSynchronization() {
                    @Override
                    public void afterCompletion(int status) {
                        deleteFiles(status == STATUS_COMMITTED ? old : written);
                    }
                });
    }

    /** Le logo du club relève des paramètres du site : seul un administrateur peut le modifier ou le supprimer. */
    private static void requireRightsOn(Media media, CurrentUser actor) {
        if (media.getSlot().reservedToAdmins() && !actor.admin()) {
            throw MediaErrors.accessReservedToAdmins();
        }
    }

    private ApiError conflict(Media media) {
        var name = names.names(List.of(media.getUpdatedBy())).getOrDefault(media.getUpdatedBy(), "");
        return MediaErrors.concurrentModification(name, media.getUpdatedAt());
    }

    /** Rogne la description ; au-delà de 300 caractères, ajoute une erreur sur le champ. */
    private static String normalize(String text, String field, List<ApiError.FieldError> errors) {
        if (text == null || text.isBlank()) {
            return null;
        }
        var crop = text.strip();
        if (crop.length() > MediaModification.DESCRIPTION_MAX) {
            errors.add(new ApiError.FieldError(
                    field,
                    "La description ne doit pas dépasser " + MediaModification.DESCRIPTION_MAX + " caractères."));
        }
        return crop;
    }

    /**
     * Supprime un média que plus aucun contenu n'utilise (FR-011) : la ligne, puis — après validation de la transaction —
     * l'original, l'aperçu complet et toutes les versions.
     *
     * @throws ApiError 409 avec la liste des contenus s'il est encore utilisé ; 404 s'il n'existe pas
     */
    @Transactional
    public void delete(UUID id, CurrentUser actor) {
        var media = read(id);
        requireRightsOn(media, actor);
        var usages = usagesDe(media.getId());
        if (!usages.isEmpty()) {
            throw MediaErrors.used(usages);
        }
        deletePermanently(media, actor.id(), "media.deleted");
    }

    /** Tous les contenus qui utilisent ce média, selon les fournisseurs de chaque module (R-10). */
    public List<UsageMedia> usagesDe(UUID mediaId) {
        return providers.stream().flatMap(f -> f.usagesDe(mediaId).stream()).toList();
    }

    /**
     * Supprime la ligne puis ses fichiers après validation. Utilisé par la suppression manuelle et par le nettoyage
     * automatique ({@code actor} nul : le système).
     */
    @Transactional
    public void deletePermanently(Media media, UUID actor, String action) {
        var files = new ArrayList<String>();
        if (media.getOriginalKey() != null) {
            files.add(media.getOriginalKey());
        }
        if (!media.isSvg()) {
            files.add(keys.preview(media.getId(), media.getCreatedAt()));
        }
        files.addAll(media.allVariantKeys());
        mediaRepository.delete(media);
        mediaRepository.flush();
        events.publishEvent(new ActivityPerformed(
                        actor, action, "MEDIA", media.getId().toString(), media.getOriginalName(), clock.instant())
                .withDetail(media.getOriginalName()));
        org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(
                new org.springframework.transaction.support.TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        deleteFiles(files); // un échec est journalisé ; le balayage nocturne reprend
                    }
                });
    }

    /** Aperçu complet (privé) d'un média, pour l'écran de recadrage ; 404 pour un SVG (il n'en a pas). */
    @Transactional(readOnly = true)
    public java.io.InputStream previewComplete(UUID id) {
        var media = read(id);
        if (media.isSvg()) {
            throw MediaErrors.notFound();
        }
        return storage.read(keys.preview(media.getId(), media.getCreatedAt()));
    }

    /**
     * Logo vectoriel : le SVG est <b>reconstruit</b> par liste blanche (R-07) ; seul le fichier propre est conservé et
     * servi. Pas d'original privé, pas d'aperçu complet, pas de recadrage.
     */
    private Media sendSvg(byte[] bytes, String originalName, Slot slot, CurrentUser actor) {
        var own = sanitizer.sanitize(bytes);
        var now = clock.instant();
        var media = Media.create(
                sanitizeName(originalName),
                FileType.SVG.typeMime(),
                slot,
                own.width(),
                own.height(),
                bytes.length,
                null,
                List.of(),
                actor.id(),
                now);
        mediaRepository.saveAndFlush(media);
        var key = keys.svg(media.getId(), now);
        try {
            storage.save(key, new java.io.ByteArrayInputStream(own.bytes()), FileType.SVG.typeMime());
        } catch (RuntimeException e) {
            deleteFiles(List.of(key));
            throw e;
        }
        media.attachFiles(
                null, List.of(new MediaVariant(own.width(), own.height(), "svg", key, own.bytes().length)), List.of());
        events.publishEvent(new ActivityPerformed(
                        actor.id(),
                        "media.uploaded",
                        "MEDIA",
                        media.getId().toString(),
                        media.getOriginalName() + " (" + slot.name() + ")",
                        now)
                .withDetail(media.getOriginalName()));
        return media;
    }

    @Transactional(readOnly = true)
    public Media read(UUID id) {
        return mediaRepository.findById(id).orElseThrow(MediaErrors::notFound);
    }

    private void deleteFiles(List<String> keys) {
        for (var key : keys) {
            try {
                storage.delete(key);
            } catch (RuntimeException e) {
                AUDIT_LOG.warn("Fichier orphelin à nettoyer plus tard : {}", key, e);
            }
        }
    }

    private static String typeOriginal(ImageProcessing.Processed processed) {
        return processed.extensionOriginal().equals("png") ? "image/png" : "image/jpeg";
    }

    private static String typeVersion(String format) {
        return format.equals("webp") ? "image/webp" : "image/jpeg";
    }

    /** Caractères de format (U+202E « de droite à gauche », U+2066 à U+2069…) et séparateurs de ligne : ils falsifient l'affichage d'un nom. */
    private static boolean isInvisibleOrBidirectional(int c) {
        int type = Character.getType(c);
        return type == Character.FORMAT || type == Character.LINE_SEPARATOR || type == Character.PARAGRAPH_SEPARATOR;
    }

    /** Nom affichable : dernier segment du chemin, sans caractère de contrôle, 255 caractères au plus. */
    static String sanitizeName(String name) {
        if (name == null) {
            return "sans-nom";
        }
        var segment = name.substring(Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\')) + 1);
        var own = segment.codePoints()
                .filter(c -> !Character.isISOControl(c) && !isInvisibleOrBidirectional(c))
                .collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append)
                .toString()
                .strip();
        if (own.isEmpty()) {
            return "sans-nom";
        }
        return own.length() > 255 ? own.substring(0, 255) : own;
    }
}
