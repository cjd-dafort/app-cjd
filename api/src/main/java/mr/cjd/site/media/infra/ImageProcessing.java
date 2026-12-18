package mr.cjd.site.media.infra;

import java.awt.Color;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.media.domain.Crop;
import mr.cjd.site.media.domain.FileType;
import mr.cjd.site.media.domain.MediaErrors;
import mr.cjd.site.media.domain.MediaVariant;
import mr.cjd.site.media.domain.Slot;
import net.coobird.thumbnailator.Thumbnails;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Traitement des photos (R-05, R-06, R-09) : redressement selon l'orientation EXIF, conversion en sRGB,
 * réencodage <b>sans aucune métadonnée</b> de l'original conservé en privé, fabrication des versions 480 / 960 /
 * 1600 px en WebP et JPEG à partir de la zone recadrée, sans jamais agrandir. Un seul traitement à la fois : la
 * mémoire du tas ne supporte pas deux décodages de 40 Mpx.
 */
@Component
public class ImageProcessing {

    private static final org.slf4j.Logger AUDIT_LOG = org.slf4j.LoggerFactory.getLogger(ImageProcessing.class);

    /** Largeurs servies, en pixels (FR-003). */
    static final int[] WIDTHS = {480, 960, 1600};

    static final int OG_WIDTH = 1200;
    static final int OG_HEIGHT = 630;

    /** Un fichier servi : ses octets et ses dimensions réelles. */
    public record GeneratedVariant(int width, int height, String format, byte[] bytes) {}

    /**
     * Résultat d'un envoi : original redressé et nettoyé, ses dimensions, les versions du recadrage par défaut et, pour une
     * photo d'action, celles du cadrage « mise en avant » 16:9 centré (vide sinon, SPEC 003.1).
     */
    public record Processed(
            byte[] original,
            byte[] preview,
            String extensionOriginal,
            int width,
            int height,
            List<GeneratedVariant> variants,
            List<GeneratedVariant> featuredVariants) {}

    /** Versions refaites d'un recadrage : principales et « mise en avant » (vide hors photo d'action). */
    public record Regenerated(List<GeneratedVariant> variants, List<GeneratedVariant> featuredVariants) {}

    static {
        SafeReaders.guarantee(); // jamais de décodage WebP natif sur un fichier reçu
    }

    private final Semaphore allowed = new Semaphore(1);
    private final float qualityWebp;
    private final float qualityJpeg;
    private final float qualityOriginal;

    ImageProcessing(
            @Value("${cjd.media.quality-webp}") int qualityWebp,
            @Value("${cjd.media.quality-jpeg}") int qualityJpeg,
            @Value("${cjd.media.quality-original}") int qualityOriginal) {
        this.qualityWebp = qualityWebp / 100f;
        this.qualityJpeg = qualityJpeg / 100f;
        this.qualityOriginal = qualityOriginal / 100f;
    }

    /**
     * Décode, redresse, nettoie et décline une photo envoyée.
     *
     * @throws ApiError 422 si l'image est illisible ; 429 si un autre traitement dure depuis plus de 5 s
     */
    public Processed process(byte[] bytes, FileType type, Slot slot) {
        return exclusive(() -> {
            var image = toSrgb(straighten(bytes, type));
            boolean transparency = image.getColorModel().hasAlpha();
            var original = transparency ? write(image, "png", -1f, false) : write(image, "jpg", qualityOriginal, false);
            var zone = Crop.center(slot, image.getWidth(), image.getHeight());
            var variants = build(image, zone, slot);
            var featured = buildFeatured(image, zone, null, slot);
            return new Processed(
                    original,
                    previewComplete(image),
                    transparency ? "png" : "jpg",
                    image.getWidth(),
                    image.getHeight(),
                    variants,
                    featured);
        });
    }

    /**
     * Photo d'un document privé (justificatif, SPEC 013) : redressée selon l'EXIF, en sRGB, sans transparence, réencodée
     * en JPEG sans aucune métadonnée (la position GPS disparaît).
     *
     * @throws ApiError 422 si l'image est illisible ; 429 si un autre traitement dure depuis plus de 5 s
     */
    public byte[] cleanPhoto(byte[] bytes, FileType type) {
        return exclusive(
                () -> write(withoutTransparency(toSrgb(straighten(bytes, type))), "jpg", qualityOriginal, false));
    }

    /** La photo entière en JPEG de 960 px au plus (jamais agrandie), pour l'écran de recadrage. */
    private byte[] previewComplete(BufferedImage image) {
        var reduced = image.getWidth() > WIDTHS[1] ? resize(image, WIDTHS[1]) : image;
        return write(withoutTransparency(reduced), "jpg", qualityJpeg, true);
    }

    /** Refabrique les versions d'un recadrage à partir de l'original conservé (US3, jamais depuis une ancienne version). */
    public List<GeneratedVariant> regenerate(byte[] original, Crop zone, Slot slot) {
        return exclusive(() -> build(decodeOriginal(original), zone, slot));
    }

    /**
     * Refabrique, en un seul décodage de l'original, les versions du cadrage principal et, pour une photo d'action,
     * celles du cadrage « mise en avant » ({@code featuredZone} {@code null} : plus grand 16:9 centré <em>dans</em> la zone
     * principale, pour qu'aucune partie écartée par l'éditeur ne devienne publique). SPEC 003.1.
     */
    public Regenerated regenerateAll(byte[] original, Crop zone, Crop featuredZone, Slot slot) {
        return exclusive(() -> {
            var image = decodeOriginal(original);
            return new Regenerated(build(image, zone, slot), buildFeatured(image, zone, featuredZone, slot));
        });
    }

    private static BufferedImage decodeOriginal(byte[] original) {
        try {
            var image = ImageIO.read(new ByteArrayInputStream(original));
            if (image == null) {
                throw MediaErrors.imageUnreadable();
            }
            return toSrgb(image);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    // ------------------------------------------------------------------ décodage

    private BufferedImage straighten(byte[] bytes, FileType type) {
        try {
            BufferedImage image;
            if (type == FileType.JPEG) {
                // Thumbnailator lit l'orientation EXIF et redresse l'image à la lecture.
                image = Thumbnails.of(new ByteArrayInputStream(bytes))
                        .scale(1.0)
                        .asBufferedImage();
            } else {
                image = ImageIO.read(new ByteArrayInputStream(bytes));
                if (image != null) {
                    // PNG et WebP : ImageIO ignore l'orientation EXIF, qui sera supprimée plus loin (FR-004).
                    image = OrientationExif.apply(image, OrientationExif.read(bytes, type));
                }
            }
            if (image == null) {
                throw MediaErrors.imageUnreadable();
            }
            return image;
        } catch (IOException | RuntimeException e) {
            if (e instanceof ApiError error) {
                throw error;
            }
            throw MediaErrors.imageUnreadable();
        }
    }

    /** Ramène l'image en sRGB (INT_RGB ou INT_ARGB) : un profil large, comme Display P3, est converti avant d'être perdu. */
    private static BufferedImage toSrgb(BufferedImage image) {
        boolean alpha = image.getColorModel().hasAlpha();
        int wanted = alpha ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB;
        if (image.getType() == wanted && image.getColorModel().getColorSpace().isCS_sRGB()) {
            return image;
        }
        var copy = new BufferedImage(image.getWidth(), image.getHeight(), wanted);
        var g = copy.createGraphics();
        g.drawImage(image, 0, 0, null);
        g.dispose();
        return copy;
    }

    // ------------------------------------------------------------------ versions

    /**
     * Versions du cadrage « mise en avant », ou liste vide si l'emplacement n'en a pas. Sans cadrage choisi, la zone est
     * tirée de la zone principale : ces versions sont publiques et leur adresse se déduit de celle de la carte, elles ne
     * doivent donc rien montrer que l'éditeur a écarté (revue sécurité SPEC 003.1).
     */
    private List<GeneratedVariant> buildFeatured(BufferedImage image, Crop mainZone, Crop featuredZone, Slot slot) {
        return slot.featuredRatio()
                .map(ratio -> {
                    var zone = featuredZone != null ? featuredZone : Crop.centerWithin(ratio, mainZone);
                    return widths(image.getSubimage(zone.x(), zone.y(), zone.w(), zone.h()));
                })
                .orElse(List.of());
    }

    private List<GeneratedVariant> build(BufferedImage image, Crop zone, Slot slot) {
        var cut = image.getSubimage(zone.x(), zone.y(), zone.w(), zone.h());
        var variants = widths(cut);
        if (slot == Slot.NEWS) {
            variants.add(shareImage(cut));
        }
        return variants;
    }

    /** Les versions WebP et JPEG d'une zone découpée, aux largeurs servies qu'elle permet (jamais agrandie). */
    private List<GeneratedVariant> widths(BufferedImage cut) {
        var zone = new Crop(0, 0, cut.getWidth(), cut.getHeight());
        var widths = new ArrayList<Integer>();
        for (int width : WIDTHS) {
            if (width <= zone.w()) {
                widths.add(width);
            }
        }
        if (widths.isEmpty()) {
            widths.add(zone.w()); // zone plus étroite que 480 px : une seule version, à sa largeur
        }
        var variants = new ArrayList<GeneratedVariant>();
        for (int width : widths) {
            var reduced = width == zone.w() ? cut : resize(cut, width);
            variants.add(new GeneratedVariant(
                    reduced.getWidth(), reduced.getHeight(), "webp", write(reduced, "webp", qualityWebp, false)));
            variants.add(new GeneratedVariant(
                    reduced.getWidth(),
                    reduced.getHeight(),
                    "jpg",
                    write(withoutTransparency(reduced), "jpg", qualityJpeg, true)));
        }
        return variants;
    }

    /**
     * Image de partage d'une couverture d'actualité (SPEC 010, R5) : bande centrée au ratio 1200:630 prise dans la zone
     * recadrée, ramenée à 1200 px de large au plus (jamais agrandie), en JPEG.
     */
    private GeneratedVariant shareImage(BufferedImage cut) {
        int h = Math.min(cut.getHeight(), (int) Math.round(cut.getWidth() * (double) OG_HEIGHT / OG_WIDTH));
        int w = Math.min(cut.getWidth(), (int) Math.round(h * (double) OG_WIDTH / OG_HEIGHT));
        var band = cut.getSubimage((cut.getWidth() - w) / 2, (cut.getHeight() - h) / 2, w, h);
        var reduced = w > OG_WIDTH ? resize(band, OG_WIDTH) : band;
        return new GeneratedVariant(
                reduced.getWidth(),
                reduced.getHeight(),
                MediaVariant.OG,
                write(withoutTransparency(reduced), "jpg", qualityJpeg, true));
    }

    private static BufferedImage resize(BufferedImage image, int width) {
        try {
            return Thumbnails.of(image).width(width).asBufferedImage();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Le JPEG n'a pas de transparence : on pose l'image sur un fond blanc. */
    private static BufferedImage withoutTransparency(BufferedImage image) {
        if (!image.getColorModel().hasAlpha()) {
            return image;
        }
        var background = new BufferedImage(image.getWidth(), image.getHeight(), BufferedImage.TYPE_INT_RGB);
        var g = background.createGraphics();
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, background.getWidth(), background.getHeight());
        g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        g.drawImage(image, 0, 0, null);
        g.dispose();
        return background;
    }

    // ------------------------------------------------------------------ encodage (aucune métadonnée écrite)

    private static byte[] write(BufferedImage image, String format, float quality, boolean progressive) {
        var writers = ImageIO.getImageWritersByFormatName(format);
        if (!writers.hasNext()) {
            throw new IllegalStateException("Aucun écrivain d'images pour le format " + format);
        }
        var writer = writers.next();
        try {
            var param = writer.getDefaultWriteParam();
            if (quality >= 0 && param.canWriteCompressed()) {
                param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                var types = param.getCompressionTypes();
                if (types != null && types.length > 0) {
                    param.setCompressionType(chooseType(types));
                }
                param.setCompressionQuality(quality);
            }
            if (progressive && param.canWriteProgressive()) {
                param.setProgressiveMode(ImageWriteParam.MODE_DEFAULT);
            }
            var output = new ByteArrayOutputStream();
            try (var stream = ImageIO.createImageOutputStream(output)) {
                writer.setOutput(stream);
                // Aucune métadonnée transmise : ni EXIF, ni XMP, ni GPS, ni miniature (SC-002).
                writer.write(null, new IIOImage(image, null, null), param);
            }
            return output.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        } finally {
            writer.dispose();
        }
    }

    /** Le WebP propose « Lossy » et « Lossless » : on veut la compression avec pertes. */
    private static String chooseType(String[] types) {
        for (var type : types) {
            if (type.equalsIgnoreCase("Lossy")) {
                return type;
            }
        }
        return types[0];
    }

    // ------------------------------------------------------------------ un seul traitement à la fois

    private final ThreadLocal<Boolean> permitsHeld = ThreadLocal.withInitial(() -> false);

    /**
     * Exécute un travail d'image <b>seul</b> : un seul décodage à la fois dans toute l'API (le tas ne supporte pas deux
     * photos de 40 Mpx). L'appelant prend le permis <b>avant</b> de lire le fichier envoyé ; {@link #process} et
     * {@link #regenerate} le réclament aussi, sans attendre s'il est déjà détenu par le même fil. Un manque de mémoire
     * (qui n'est pas une {@code RuntimeException}) devient un 503 au lieu de faire tomber l'API.
     *
     * @throws ApiError 429 si un autre traitement dure depuis plus de 5 s ; 503 en cas de manque de mémoire
     */
    public <T> T exclusive(java.util.function.Supplier<T> working) {
        if (permitsHeld.get()) {
            return working.get();
        }
        try {
            if (!allowed.tryAcquire(5, TimeUnit.SECONDS)) {
                throw ApiError.tooManyRequests(5);
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw ApiError.tooManyRequests(5);
        }
        permitsHeld.set(true);
        try {
            return working.get();
        } catch (OutOfMemoryError e) {
            AUDIT_LOG.error("Mémoire insuffisante pour traiter une image", e);
            throw MediaErrors.serverOverride();
        } finally {
            permitsHeld.set(false);
            allowed.release();
        }
    }
}
