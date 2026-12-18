package mr.cjd.site.media.domain;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * Fabrique les clés de stockage (research.md R-03). Le dossier {@code {aaaa}/{mm}} est celui de la date d'envoi ; le
 * nom d'origine d'un fichier n'entre jamais dans une clé. La révision change à chaque recadrage : un nom de fichier
 * ne désigne donc jamais deux contenus différents (cache d'un an, FR-007).
 */
@Component
public class StorageKeys {

    /** Préfixe des originaux : jamais servi au public (R-04). */
    public static final String PRIVATE_PREFIX = "private/";

    private final ZoneId timezone;

    StorageKeys(Clock clock) {
        this.timezone = clock.getZone();
    }

    /** {@code 2026/10/<uuid>-r1-960.webp} */
    public String version(UUID id, Instant upload, int revision, int width, String format) {
        var extension = MediaVariant.OG.equals(format) ? "og.jpg" : format; // l'image de partage reste un .jpg
        return folder(upload) + "/" + id + "-r" + revision + "-" + width + "." + extension;
    }

    /** {@code 2026/10/<uuid>-r1-f960.webp} : version du cadrage « mise en avant » (16:9) d'une action, SPEC 003.1. */
    public String featuredVersion(UUID id, Instant upload, int revision, int width, String format) {
        return folder(upload) + "/" + id + "-r" + revision + "-f" + width + "." + format;
    }

    /** {@code 2026/10/<uuid>-r1.svg} : un SVG n'a ni largeur ni recadrage. */
    public String svg(UUID id, Instant upload) {
        return folder(upload) + "/" + id + "-r1.svg";
    }

    /** {@code privateItem/2026/10/<uuid>.jpg} */
    public String original(UUID id, Instant upload, String extension) {
        return PRIVATE_PREFIX + folder(upload) + "/" + id + "." + extension;
    }

    /**
     * {@code privateItem/2026/10/<uuid>-preview.jpg} : la photo entière réduite à 960 px, pour choisir la zone du recadrage.
     * Privée comme l'original (une zone écartée du recadrage ne doit pas devenir publique) ; servie par une route
     * authentifiée.
     */
    public String preview(UUID id, Instant upload) {
        return PRIVATE_PREFIX + folder(upload) + "/" + id + "-apercu.jpg";
    }

    private String folder(Instant upload) {
        var date = upload.atZone(timezone);
        return "%04d/%02d".formatted(date.getYear(), date.getMonthValue());
    }
}
