package mr.cjd.site.medias.infra;

import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import mr.cjd.site.medias.domaine.TypeFichier;

/**
 * Orientation EXIF des PNG (bloc {@code eXIf}) et des WebP (bloc {@code EXIF}). Les JPEG sont redressés par Thumbnailator
 * à la lecture ; ces deux formats ne le sont pas par {@code ImageIO}, et comme les métadonnées sont ensuite supprimées,
 * une photo tournée s'afficherait de travers (FR-004, SC-004). Toute lecture hors limites donne l'orientation normale :
 * un fichier mal formé n'est jamais une raison de refuser la photo.
 */
final class OrientationExif {

    private static final int TAG_ORIENTATION = 0x0112;

    private OrientationExif() {}

    /** Orientation de 1 (normale) à 8 ; 1 si le fichier n'en déclare pas ou si elle est illisible. */
    static int lire(byte[] octets, TypeFichier type) {
        try {
            byte[] tiff = switch (type) {
                case PNG -> blocPng(octets);
                case WEBP -> blocWebp(octets);
                default -> null;
            };
            return tiff == null ? 1 : orientationDuTiff(tiff);
        } catch (RuntimeException e) {
            return 1; // IndexOutOfBounds, BufferUnderflow… : données tronquées ou mensongères
        }
    }

    /** Applique l'orientation EXIF à l'image décodée et renvoie l'image redressée. */
    static BufferedImage appliquer(BufferedImage image, int orientation) {
        if (orientation < 2 || orientation > 8) {
            return image;
        }
        int l = image.getWidth();
        int h = image.getHeight();
        boolean echange = orientation >= 5;
        var transformation = switch (orientation) {
            case 2 -> new AffineTransform(-1, 0, 0, 1, l, 0); // miroir horizontal
            case 3 -> new AffineTransform(-1, 0, 0, -1, l, h); // demi-tour
            case 4 -> new AffineTransform(1, 0, 0, -1, 0, h); // miroir vertical
            case 5 -> new AffineTransform(0, 1, 1, 0, 0, 0); // transposition
            case 6 -> new AffineTransform(0, 1, -1, 0, h, 0); // quart de tour horaire
            case 7 -> new AffineTransform(0, -1, -1, 0, h, l); // transposition inverse
            default -> new AffineTransform(0, -1, 1, 0, 0, l); // 8 : quart de tour antihoraire
        };
        int type = image.getColorModel().hasAlpha() ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB;
        var redressee = new BufferedImage(echange ? h : l, echange ? l : h, type);
        var g = redressee.createGraphics();
        g.drawImage(image, transformation, null);
        g.dispose();
        return redressee;
    }

    // ------------------------------------------------------------------ conteneurs

    private static byte[] blocPng(byte[] o) {
        int p = 8; // après la signature
        while (p + 12 <= o.length) {
            int longueur = ByteBuffer.wrap(o, p, 4).getInt();
            var nom = new String(o, p + 4, 4, StandardCharsets.ISO_8859_1);
            if (longueur < 0 || p + 12L + longueur > o.length) {
                return null;
            }
            if (nom.equals("eXIf")) {
                return java.util.Arrays.copyOfRange(o, p + 8, p + 8 + longueur);
            }
            if (nom.equals("IDAT")) {
                return null; // eXIf doit précéder les données d'image
            }
            p += 12 + longueur;
        }
        return null;
    }

    private static byte[] blocWebp(byte[] o) {
        var corps = ByteBuffer.wrap(o, 12, o.length - 12).order(ByteOrder.LITTLE_ENDIAN);
        while (corps.remaining() >= 8) {
            var id = new byte[4];
            corps.get(id);
            int taille = corps.getInt();
            if (taille < 0 || taille > corps.remaining()) {
                return null;
            }
            if (new String(id, StandardCharsets.ISO_8859_1).equals("EXIF")) {
                var donnees = new byte[taille];
                corps.get(donnees);
                // Certains logiciels préfixent le bloc par « Exif\0\0 ».
                boolean prefixe = taille > 6
                        && new String(donnees, 0, 4, StandardCharsets.ISO_8859_1).equals("Exif")
                        && donnees[4] == 0
                        && donnees[5] == 0;
                return prefixe ? java.util.Arrays.copyOfRange(donnees, 6, taille) : donnees;
            }
            corps.position(corps.position() + taille + (taille & 1));
        }
        return null;
    }

    // ------------------------------------------------------------------ TIFF

    private static int orientationDuTiff(byte[] tiff) {
        var b = ByteBuffer.wrap(tiff);
        var ordre = (char) tiff[0] == 'I' ? ByteOrder.LITTLE_ENDIAN : ByteOrder.BIG_ENDIAN;
        b.order(ordre);
        if (tiff.length < 8 || b.getShort(2) != 42) {
            return 1;
        }
        int ifd = b.getInt(4);
        int entrees = b.getShort(ifd) & 0xFFFF;
        for (int i = 0; i < entrees; i++) {
            int debut = ifd + 2 + 12 * i;
            if ((b.getShort(debut) & 0xFFFF) == TAG_ORIENTATION) {
                int valeur = b.getShort(debut + 8) & 0xFFFF;
                return valeur >= 1 && valeur <= 8 ? valeur : 1;
            }
        }
        return 1;
    }
}
