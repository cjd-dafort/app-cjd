package mr.cjd.site.media.domain;

import java.io.IOException;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import mr.cjd.site.common.Language;
import mr.cjd.site.media.api.MediaApi;
import mr.cjd.site.media.api.MediaStorage;
import mr.cjd.site.media.api.PublicImage;
import mr.cjd.site.media.api.ShareImage;
import mr.cjd.site.media.infra.MediaRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
class MediaApiImpl implements MediaApi {

    private static final Logger LOG = LoggerFactory.getLogger(MediaApiImpl.class);

    private final MediaRepository mediaRepository;
    private final MediaStorage storage;
    private final MediaService mediaService;
    private final org.springframework.core.env.Environment environment;

    MediaApiImpl(
            MediaRepository mediaRepository,
            MediaStorage storage,
            MediaService mediaService,
            org.springframework.core.env.Environment environment) {
        this.mediaRepository = mediaRepository;
        this.storage = storage;
        this.mediaService = mediaService;
        this.environment = environment;
    }

    /** Réservée au module demo : refusée hors du mode démonstration (sans quota ni contrôle de rôle). */
    @Override
    public UUID importDemo(byte[] content, String originalName, String slot, String altFr, String altAr, UUID author) {
        if (!environment.getProperty("cjd.demo.mode", Boolean.class, false)) {
            throw new IllegalStateException("Import de démonstration refusé : le mode démonstration est inactif");
        }
        return mediaService
                .importDemo(content, originalName, Slot.valueOf(slot), altFr, altAr, author)
                .getId();
    }

    @Override
    @Transactional(readOnly = true)
    public PublicImage image(UUID mediaId, Language language) {
        var media = mediaRepository
                .findById(mediaId)
                .orElseThrow(() -> new IllegalArgumentException("Média inconnu : " + mediaId));
        if (media.isSvg()) {
            var svg = media.getVariants().get(0);
            var alt = alt(media, language);
            return new PublicImage(url(svg), "", "", media.getWidth(), media.getHeight(), alt, alt.isEmpty());
        }
        return publicImage(media, media.getVariants(), language);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<PublicImage> featuredImage(UUID mediaId, Language language) {
        return mediaRepository
                .findById(mediaId)
                .filter(media -> !media.isSvg() && !media.getFeaturedVariants().isEmpty())
                .map(media -> publicImage(media, media.getFeaturedVariants(), language));
    }

    /** Image publique d'un jeu de versions : JPEG médian en repli, {@code srcset} WebP et JPEG. */
    private PublicImage publicImage(Media media, List<MediaVariant> variants, Language language) {
        var alt = alt(media, language);
        var webp = byFormat(variants, "webp");
        var jpeg = byFormat(variants, "jpg");
        var fallback = jpeg.get(jpeg.size() / 2); // JPEG médian : 960 px quand trois largeurs existent
        return new PublicImage(
                url(fallback), srcset(webp), srcset(jpeg), fallback.width(), fallback.height(), alt, alt.isEmpty());
    }

    /** Description dans la langue demandée, ou chaîne vide (le site affiche alors un repère). */
    private static String alt(Media media, Language language) {
        var description = language == Language.AR ? media.getAltAr() : media.getAltFr();
        return description == null || description.isBlank() ? "" : description;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<String> slotOf(UUID mediaId) {
        return mediaRepository.findById(mediaId).map(media -> media.getSlot().name());
    }

    @Override
    @Transactional(readOnly = true)
    public Set<UUID> withoutFrDescription(Collection<UUID> mediaIds) {
        return mediaRepository.findAllById(mediaIds).stream()
                .filter(m -> m.getAltFr() == null || m.getAltFr().isBlank())
                .map(Media::getId)
                .collect(Collectors.toSet());
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<ShareImage> shareImage(UUID mediaId) {
        return mediaRepository.findById(mediaId).flatMap(media -> {
            var og = media.getVariants().stream()
                    .filter(v -> v.format().equals(MediaVariant.OG))
                    .findFirst();
            var chosen = og.or(() -> media.getVariants().stream()
                    .filter(v -> v.format().equals("jpg"))
                    .max(Comparator.comparingInt(MediaVariant::width)));
            return chosen.map(v -> new ShareImage(url(v), v.width(), v.height()));
        });
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<byte[]> printImage(UUID mediaId) {
        return mediaRepository
                .findById(mediaId)
                .flatMap(media -> byFormat(media.getVariants(), "jpg").stream().reduce((small, large) -> large))
                .flatMap(largest -> {
                    try (var content = storage.read(largest.key())) {
                        return Optional.of(content.readAllBytes());
                    } catch (IOException | RuntimeException e) {
                        LOG.warn("Image à imprimer illisible : média {}", mediaId, e);
                        return Optional.empty();
                    }
                });
    }

    private static List<MediaVariant> byFormat(List<MediaVariant> variants, String format) {
        return variants.stream()
                .filter(v -> v.format().equals(format))
                .sorted(Comparator.comparingInt(MediaVariant::width))
                .toList();
    }

    private String srcset(List<MediaVariant> variants) {
        return variants.stream().map(v -> url(v) + " " + v.width() + "w").collect(Collectors.joining(", "));
    }

    private String url(MediaVariant variant) {
        return storage.urlPublic(variant.key()).toString();
    }
}
