package mr.cjd.site.medias.domaine;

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
public class ClesStockage {

    /** Préfixe des originaux : jamais servi au public (R-04). */
    public static final String PREFIXE_PRIVE = "prive/";

    private final ZoneId fuseau;

    ClesStockage(Clock horloge) {
        this.fuseau = horloge.getZone();
    }

    /** {@code 2026/10/<uuid>-r1-960.webp} */
    public String version(UUID id, Instant envoi, int revision, int largeur, String format) {
        return dossier(envoi) + "/" + id + "-r" + revision + "-" + largeur + "." + format;
    }

    /** {@code 2026/10/<uuid>-r1.svg} : un SVG n'a ni largeur ni recadrage. */
    public String svg(UUID id, Instant envoi) {
        return dossier(envoi) + "/" + id + "-r1.svg";
    }

    /** {@code prive/2026/10/<uuid>.jpg} */
    public String original(UUID id, Instant envoi, String extension) {
        return PREFIXE_PRIVE + dossier(envoi) + "/" + id + "." + extension;
    }

    /**
     * {@code prive/2026/10/<uuid>-apercu.jpg} : la photo entière réduite à 960 px, pour choisir la zone du recadrage.
     * Privée comme l'original (une zone écartée du recadrage ne doit pas devenir publique) ; servie par une route
     * authentifiée.
     */
    public String apercu(UUID id, Instant envoi) {
        return PREFIXE_PRIVE + dossier(envoi) + "/" + id + "-apercu.jpg";
    }

    private String dossier(Instant envoi) {
        var date = envoi.atZone(fuseau);
        return "%04d/%02d".formatted(date.getYear(), date.getMonthValue());
    }
}
