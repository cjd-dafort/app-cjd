package mr.cjd.site.media.api;

/**
 * Image de partage (Open Graph) d'une couverture d'actualité : adresse publique absolue d'un JPEG au ratio 1200:630 et
 * ses dimensions réelles (SPEC 010, FR-005).
 */
public record ShareImage(String url, int width, int height) {}
