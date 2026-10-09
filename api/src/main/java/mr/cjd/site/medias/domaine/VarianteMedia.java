package mr.cjd.site.medias.domaine;

/**
 * Un fichier servi au public (R-09) : largeur, hauteur, format ({@code webp}, {@code jpg} ou {@code svg}), clé de
 * stockage et poids en octets. La clé ne commence jamais par {@code prive/} (R-04).
 */
public record VarianteMedia(int largeur, int hauteur, String format, String cle, int poids) {

    public VarianteMedia {
        if (cle == null || cle.isBlank() || cle.startsWith("prive/")) {
            throw new IllegalArgumentException("Une version publique ne peut pas être privée : " + cle);
        }
        if (!format.equals("webp") && !format.equals("jpg") && !format.equals("svg")) {
            throw new IllegalArgumentException("Format de version inconnu : " + format);
        }
    }
}
