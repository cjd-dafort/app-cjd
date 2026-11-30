package mr.cjd.site.media.domain;

/**
 * Un fichier servi au public (R-09) : largeur, hauteur, format ({@code webp}, {@code jpg}, {@code svg} ou {@code og}), clé de
 * stockage et poids en octets. La clé ne commence jamais par {@code privateItem/} (R-04).
 */
public record MediaVariant(int width, int height, String format, String key, int weight) {

    /** Image de partage (Open Graph) 1200 × 630 d'une couverture d'actualité : un JPEG, hors {@code srcset} (SPEC 010). */
    public static final String OG = "og";

    public MediaVariant {
        if (key == null || key.isBlank() || key.startsWith("private/")) {
            throw new IllegalArgumentException("Une version publique ne peut pas être privée : " + key);
        }
        if (!format.equals("webp") && !format.equals("jpg") && !format.equals("svg") && !format.equals(OG)) {
            throw new IllegalArgumentException("Format de version inconnu : " + format);
        }
    }
}
