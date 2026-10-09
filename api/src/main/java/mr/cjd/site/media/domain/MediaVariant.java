package mr.cjd.site.media.domain;

/**
 * Un fichier servi au public (R-09) : largeur, hauteur, format ({@code webp}, {@code jpg} ou {@code svg}), clé de
 * stockage et poids en octets. La clé ne commence jamais par {@code privateItem/} (R-04).
 */
public record MediaVariant(int width, int height, String format, String key, int weight) {

    public MediaVariant {
        if (key == null || key.isBlank() || key.startsWith("private/")) {
            throw new IllegalArgumentException("Une version publique ne peut pas être privée : " + key);
        }
        if (!format.equals("webp") && !format.equals("jpg") && !format.equals("svg")) {
            throw new IllegalArgumentException("Format de version inconnu : " + format);
        }
    }
}
