package mr.cjd.site.media.infra;

import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import mr.cjd.site.media.domain.FileType;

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
    static int read(byte[] bytes, FileType type) {
        try {
            byte[] tiff = switch (type) {
                case PNG -> blockPng(bytes);
                case WEBP -> blockWebp(bytes);
                default -> null;
            };
            return tiff == null ? 1 : orientationDuTiff(tiff);
        } catch (RuntimeException e) {
            return 1; // IndexOutOfBounds, BufferUnderflow… : données tronquées ou mensongères
        }
    }

    /** Applique l'orientation EXIF à l'image décodée et renvoie l'image redressée. */
    static BufferedImage apply(BufferedImage image, int orientation) {
        if (orientation < 2 || orientation > 8) {
            return image;
        }
        int l = image.getWidth();
        int h = image.getHeight();
        boolean exchange = orientation >= 5;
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
        var straightened = new BufferedImage(exchange ? h : l, exchange ? l : h, type);
        var g = straightened.createGraphics();
        g.drawImage(image, transformation, null);
        g.dispose();
        return straightened;
    }

    // ------------------------------------------------------------------ conteneurs

    private static byte[] blockPng(byte[] o) {
        int p = 8; // après la signature
        while (p + 12 <= o.length) {
            int length = ByteBuffer.wrap(o, p, 4).getInt();
            var name = new String(o, p + 4, 4, StandardCharsets.ISO_8859_1);
            if (length < 0 || p + 12L + length > o.length) {
                return null;
            }
            if (name.equals("eXIf")) {
                return java.util.Arrays.copyOfRange(o, p + 8, p + 8 + length);
            }
            if (name.equals("IDAT")) {
                return null; // eXIf doit précéder les données d'image
            }
            p += 12 + length;
        }
        return null;
    }

    private static byte[] blockWebp(byte[] o) {
        var body = ByteBuffer.wrap(o, 12, o.length - 12).order(ByteOrder.LITTLE_ENDIAN);
        while (body.remaining() >= 8) {
            var id = new byte[4];
            body.get(id);
            int size = body.getInt();
            if (size < 0 || size > body.remaining()) {
                return null;
            }
            if (new String(id, StandardCharsets.ISO_8859_1).equals("EXIF")) {
                var data = new byte[size];
                body.get(data);
                // Certains logiciels préfixent le bloc par « Exif\0\0 ».
                boolean prefix = size > 6
                        && new String(data, 0, 4, StandardCharsets.ISO_8859_1).equals("Exif")
                        && data[4] == 0
                        && data[5] == 0;
                return prefix ? java.util.Arrays.copyOfRange(data, 6, size) : data;
            }
            body.position(body.position() + size + (size & 1));
        }
        return null;
    }

    // ------------------------------------------------------------------ TIFF

    private static int orientationDuTiff(byte[] tiff) {
        var b = ByteBuffer.wrap(tiff);
        var order = (char) tiff[0] == 'I' ? ByteOrder.LITTLE_ENDIAN : ByteOrder.BIG_ENDIAN;
        b.order(order);
        if (tiff.length < 8 || b.getShort(2) != 42) {
            return 1;
        }
        int ifd = b.getInt(4);
        int entries = b.getShort(ifd) & 0xFFFF;
        for (int i = 0; i < entries; i++) {
            int start = ifd + 2 + 12 * i;
            if ((b.getShort(start) & 0xFFFF) == TAG_ORIENTATION) {
                int value = b.getShort(start + 8) & 0xFFFF;
                return value >= 1 && value <= 8 ? value : 1;
            }
        }
        return 1;
    }
}
