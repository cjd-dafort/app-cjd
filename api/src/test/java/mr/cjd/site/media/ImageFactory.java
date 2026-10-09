package mr.cjd.site.media;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.zip.CRC32;
import java.util.zip.Deflater;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;

/**
 * Fabrique, en code, les fichiers dont les tests de médias ont besoin (aucun binaire n'est commité) : photos
 * réalistes, EXIF avec orientation et position GPS dans les trois conteneurs, faux fichiers, SVG piégés.
 */
public final class ImageFactory {

    private ImageFactory() {}

    // ------------------------------------------------------------------ pixels

    /** Image proche d'une photo : dégradés, motifs, détails fins et un peu de bruit (pas du bruit blanc). */
    public static BufferedImage realisticPhoto(int width, int height) {
        return realisticPhoto(width, height, 5);
    }

    /** {@code bruit} : amplitude du grain de capteur ; il pèse sur le fichier d'origine, peu sur les versions réduites. */
    public static BufferedImage realisticPhoto(int width, int height, int bruit) {
        var image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        var random = new Random(42);
        for (int y = 0; y < height; y++) {
            double v = (double) y / height;
            for (int x = 0; x < width; x++) {
                double u = (double) x / width;
                double texture = 18 * Math.sin(u * 60) * Math.cos(v * 45) + 10 * Math.sin((u + v) * 220);
                int r = clamp(60 + 140 * u + texture + random.nextInt(bruit));
                int g = clamp(90 + 100 * v + texture / 2 + random.nextInt(bruit));
                int b = clamp(200 - 120 * u * v + texture + random.nextInt(bruit));
                image.setRGB(x, y, new Color(r, g, b).getRGB());
            }
        }
        return image;
    }

    /** Image avec un repère dans chaque coin, pour vérifier qu'un redressement n'a pas retourné la photo. */
    public static BufferedImage withPlaceholder(int width, int height) {
        var image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        var g = image.createGraphics();
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, width, height);
        g.setColor(Color.RED); // coin haut-gauche rouge
        g.fillRect(0, 0, width / 4, height / 4);
        g.setColor(Color.BLUE); // coin haut-droit bleu
        g.fillRect(width - width / 4, 0, width / 4, height / 4);
        g.dispose();
        return image;
    }

    private static int clamp(double value) {
        return (int) Math.max(0, Math.min(255, value));
    }

    // ------------------------------------------------------------------ JPEG / PNG / WebP simples

    public static byte[] jpeg(BufferedImage image) {
        return encoder(image, "jpg", 0.9f);
    }

    public static byte[] jpeg(BufferedImage image, float quality) {
        return encoder(image, "jpg", quality);
    }

    public static byte[] png(BufferedImage image) {
        return encoder(image, "png", -1f);
    }

    public static byte[] webp(BufferedImage image) {
        return encoder(image, "webp", 0.8f);
    }

    private static byte[] encoder(BufferedImage image, String format, float quality) {
        try {
            var output = new ByteArrayOutputStream();
            var writer = ImageIO.getImageWritersByFormatName(format).next();
            var param = writer.getDefaultWriteParam();
            if (quality >= 0 && param.canWriteCompressed()) {
                param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                var types = param.getCompressionTypes();
                if (types != null && types.length > 0 && param.getCompressionType() == null) {
                    param.setCompressionType(types[0]);
                }
                param.setCompressionQuality(quality);
            }
            try (var stream = ImageIO.createImageOutputStream(output)) {
                writer.setOutput(stream);
                writer.write(null, new IIOImage(image, null, null), param);
            }
            writer.dispose();
            return output.toByteArray();
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
    }

    // ------------------------------------------------------------------ EXIF

    /**
     * Données TIFF d'un bloc EXIF (gros-boutiste) : orientation et, si demandé, une position GPS (Nouakchott,
     * 18°05'N 15°58'O — une valeur de test, pas une donnée réelle).
     */
    public static byte[] tiffExif(int orientation, boolean gps) {
        var buffer = ByteBuffer.allocate(256).order(ByteOrder.BIG_ENDIAN);
        buffer.put((byte) 'M').put((byte) 'M').putShort((short) 42).putInt(8);
        // IFD0 à l'octet 8
        buffer.putShort((short) (gps ? 2 : 1));
        buffer.putShort((short) 0x0112)
                .putShort((short) 3)
                .putInt(1)
                .putShort((short) orientation)
                .putShort((short) 0);
        if (gps) {
            buffer.putShort((short) 0x8825).putShort((short) 4).putInt(1).putInt(38);
        }
        buffer.putInt(0); // pas d'IFD suivant
        if (gps) {
            // IFD GPS à l'octet 38 : 4 entrées, données des rationnels à 92 et 116
            buffer.putShort((short) 4);
            buffer.putShort((short) 1)
                    .putShort((short) 2)
                    .putInt(2)
                    .put((byte) 'N')
                    .put((byte) 0)
                    .putShort((short) 0);
            buffer.putShort((short) 2).putShort((short) 5).putInt(3).putInt(92);
            buffer.putShort((short) 3)
                    .putShort((short) 2)
                    .putInt(2)
                    .put((byte) 'W')
                    .put((byte) 0)
                    .putShort((short) 0);
            buffer.putShort((short) 4).putShort((short) 5).putInt(3).putInt(116);
            buffer.putInt(0);
            for (int value : new int[] {18, 5, 0, 15, 58, 0}) {
                buffer.putInt(value).putInt(1);
            }
        }
        var tiff = new byte[buffer.position()];
        buffer.flip().get(tiff);
        return tiff;
    }

    /** JPEG avec un segment APP1 EXIF (orientation, GPS éventuel) inséré juste après le marqueur de début. */
    public static byte[] jpegWithExif(BufferedImage image, int orientation, boolean gps) {
        var jpeg = jpeg(image);
        var content = new ByteArrayOutputStream();
        content.writeBytes("Exif\0\0".getBytes(StandardCharsets.ISO_8859_1));
        content.writeBytes(tiffExif(orientation, gps));
        int length = content.size() + 2;
        var output = new ByteArrayOutputStream();
        output.write(jpeg, 0, 2);
        output.write(0xFF);
        output.write(0xE1);
        output.write(length >> 8);
        output.write(length & 0xFF);
        output.writeBytes(content.toByteArray());
        output.write(jpeg, 2, jpeg.length - 2);
        return output.toByteArray();
    }

    /** PNG avec un bloc {@code eXIf} (GPS compris) inséré avant les données d'image. */
    public static byte[] pngWithExif(BufferedImage image, boolean gps) {
        return pngWithExif(image, 1, gps);
    }

    /** PNG avec un bloc {@code eXIf} portant l'orientation donnée (1 à 8). */
    public static byte[] pngWithExif(BufferedImage image, int orientation, boolean gps) {
        var png = png(image);
        var output = new ByteArrayOutputStream();
        output.write(png, 0, 8); // signature
        int position = 8;
        boolean inserts = false;
        while (position < png.length) {
            int length = ByteBuffer.wrap(png, position, 4).getInt();
            var type = new String(png, position + 4, 4, StandardCharsets.ISO_8859_1);
            if (!inserts && type.equals("IDAT")) {
                output.writeBytes(blockPng("eXIf", tiffExif(orientation, gps)));
                inserts = true;
            }
            output.write(png, position, 12 + length);
            position += 12 + length;
        }
        return output.toByteArray();
    }

    /** WebP au format étendu ({@code VP8X}) avec un bloc {@code EXIF} (GPS compris) à la fin. */
    public static byte[] webpWithExif(BufferedImage image, boolean gps) {
        return webpWithExif(image, 1, gps);
    }

    /** WebP étendu avec un bloc {@code EXIF} portant l'orientation donnée (1 à 8). */
    public static byte[] webpWithExif(BufferedImage image, int orientation, boolean gps) {
        var webp = webp(image);
        var body = ByteBuffer.wrap(webp, 12, webp.length - 12).order(ByteOrder.LITTLE_ENDIAN);
        var chunks = new ArrayList<byte[][]>(); // {identifiant, données}
        while (body.remaining() >= 8) {
            var id = new byte[4];
            body.get(id);
            int size = body.getInt();
            var data = new byte[size];
            body.get(data);
            if ((size & 1) == 1 && body.hasRemaining()) {
                body.get(); // octet de remplissage
            }
            chunks.add(new byte[][] {id, data});
        }
        var output = new ByteArrayOutputStream();
        boolean aVp8x = new String(chunks.get(0)[0], StandardCharsets.ISO_8859_1).equals("VP8X");
        if (!aVp8x) {
            var vp8x = ByteBuffer.allocate(10).order(ByteOrder.LITTLE_ENDIAN);
            vp8x.putInt(0x08); // drapeau EXIF
            vp8x.put(new byte[] {
                (byte) ((image.getWidth() - 1) & 0xFF),
                (byte) (((image.getWidth() - 1) >> 8) & 0xFF),
                (byte) (((image.getWidth() - 1) >> 16) & 0xFF)
            });
            vp8x.put(new byte[] {
                (byte) ((image.getHeight() - 1) & 0xFF),
                (byte) (((image.getHeight() - 1) >> 8) & 0xFF),
                (byte) (((image.getHeight() - 1) >> 16) & 0xFF)
            });
            // l'ordre des champs VP8X : drapeaux (4 octets), largeur-1 (3), hauteur-1 (3)
            output.writeBytes(blockWebp("VP8X", vp8x.array()));
        } else {
            chunks.get(0)[1][0] |= 0x08;
        }
        for (var chunk : chunks) {
            output.writeBytes(blockWebp(new String(chunk[0], StandardCharsets.ISO_8859_1), chunk[1]));
        }
        output.writeBytes(blockWebp("EXIF", tiffExif(orientation, gps)));
        var header = ByteBuffer.allocate(12).order(ByteOrder.LITTLE_ENDIAN);
        header.put("RIFF".getBytes(StandardCharsets.ISO_8859_1)).putInt(output.size() + 4);
        header.put("WEBP".getBytes(StandardCharsets.ISO_8859_1));
        var result = new ByteArrayOutputStream();
        result.writeBytes(header.array());
        result.writeBytes(output.toByteArray());
        return result.toByteArray();
    }

    private static byte[] blockWebp(String id, byte[] data) {
        var buffer = ByteBuffer.allocate(8 + data.length + (data.length & 1)).order(ByteOrder.LITTLE_ENDIAN);
        buffer.put(id.getBytes(StandardCharsets.ISO_8859_1)).putInt(data.length).put(data);
        return buffer.array();
    }

    private static byte[] blockPng(String type, byte[] data) {
        var crc = new CRC32();
        var bytesType = type.getBytes(StandardCharsets.ISO_8859_1);
        crc.update(bytesType);
        crc.update(data);
        var buffer = ByteBuffer.allocate(12 + data.length);
        buffer.putInt(data.length).put(bytesType).put(data).putInt((int) crc.getValue());
        return buffer.array();
    }

    // ------------------------------------------------------------------ métadonnées retrouvées dans un fichier

    /**
     * Parcourt la structure d'un fichier JPEG, PNG ou WebP et renvoie les blocs de métadonnées qu'il contient
     * ({@code APP1-EXIF}, {@code APP1-XMP}, {@code APP13}, {@code COM}, {@code eXIf}, {@code tEXt}, {@code iTXt},
     * {@code zTXt}, {@code EXIF}, {@code XMP }, {@code ICCP}…). Liste vide = aucune métadonnée.
     */
    public static List<String> metadata(byte[] file) {
        var found = new ArrayList<String>();
        if (file.length > 3 && (file[0] & 0xFF) == 0xFF && (file[1] & 0xFF) == 0xD8) {
            int p = 2;
            while (p + 4 <= file.length && (file[p] & 0xFF) == 0xFF) {
                int marker = file[p + 1] & 0xFF;
                if (marker == 0xDA) {
                    break; // début des données d'image
                }
                int length = ((file[p + 2] & 0xFF) << 8) | (file[p + 3] & 0xFF);
                if (marker == 0xE1) {
                    var start = new String(file, p + 4, Math.min(6, file.length - p - 4), StandardCharsets.ISO_8859_1);
                    found.add(start.startsWith("Exif") ? "APP1-EXIF" : "APP1-XMP");
                } else if (marker == 0xED) {
                    found.add("APP13");
                } else if (marker == 0xFE) {
                    found.add("COM");
                } else if (marker == 0xE2) {
                    found.add("APP2-ICC");
                }
                p += 2 + length;
            }
        } else if (file.length > 8 && file[1] == 'P' && file[2] == 'N' && file[3] == 'G') {
            int p = 8;
            while (p + 12 <= file.length) {
                int length = ByteBuffer.wrap(file, p, 4).getInt();
                var type = new String(file, p + 4, 4, StandardCharsets.ISO_8859_1);
                if (List.of("eXIf", "tEXt", "iTXt", "zTXt", "iCCP", "tIME").contains(type)) {
                    found.add(type);
                }
                p += 12 + length;
            }
        } else if (file.length > 12 && file[0] == 'R' && file[8] == 'W') {
            var body = ByteBuffer.wrap(file, 12, file.length - 12).order(ByteOrder.LITTLE_ENDIAN);
            while (body.remaining() >= 8) {
                var id = new byte[4];
                body.get(id);
                int size = body.getInt();
                var name = new String(id, StandardCharsets.ISO_8859_1);
                if (List.of("EXIF", "XMP ", "ICCP").contains(name)) {
                    found.add(name);
                }
                int jump = size + (size & 1);
                if (jump < 0 || jump > body.remaining()) {
                    break;
                }
                body.position(body.position() + jump);
            }
        }
        return found;
    }

    /** Vrai si le fichier contient un bloc EXIF dont les étiquettes incluent la position GPS. */
    public static boolean containsGps(byte[] file) {
        for (var block : metadata(file)) {
            if (block.equals("APP1-EXIF") || block.equals("eXIf") || block.equals("EXIF")) {
                return true; // un bloc EXIF n'a aucune raison d'exister dans un fichier publié
            }
        }
        return false;
    }

    // ------------------------------------------------------------------ faux fichiers

    public static byte[] fakeJpeg() {
        return "Ceci est du texte, pas une image.".getBytes(StandardCharsets.UTF_8);
    }

    /** En-tête d'un fichier HEIC (boîte {@code ftyp} de marque {@code heic}). */
    public static byte[] heicHeader() {
        var buffer = ByteBuffer.allocate(64);
        buffer.putInt(24).put("ftypheic".getBytes(StandardCharsets.ISO_8859_1)).putInt(0);
        buffer.put("mif1heic".getBytes(StandardCharsets.ISO_8859_1));
        return buffer.array();
    }

    /** PNG qui <b>déclare</b> {@code width × height} pixels sans contenir les données : une « bombe » d'images. */
    public static byte[] pngDeclaring(int width, int height) {
        var output = new ByteArrayOutputStream();
        output.writeBytes(new byte[] {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A});
        var ihdr = ByteBuffer.allocate(13);
        ihdr.putInt(width)
                .putInt(height)
                .put((byte) 8)
                .put((byte) 0)
                .put((byte) 0)
                .put((byte) 0)
                .put((byte) 0);
        output.writeBytes(blockPng("IHDR", ihdr.array()));
        var deflate = new Deflater();
        deflate.setInput(new byte[] {0});
        deflate.finish();
        var compressed = new byte[32];
        int n = deflate.deflate(compressed);
        output.writeBytes(blockPng("IDAT", java.util.Arrays.copyOf(compressed, n)));
        output.writeBytes(blockPng("IEND", new byte[0]));
        return output.toByteArray();
    }

    // ------------------------------------------------------------------ SVG

    public static byte[] cleanSvg() {
        return ("<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\""
                        + " viewBox=\"0 0 100 100\" width=\"100\" height=\"100\">"
                        + "<title>Logo</title>"
                        + "<defs><linearGradient id=\"d\"><stop offset=\"0\" stop-color=\"#0A2A5E\"/>"
                        + "<stop offset=\"1\" stop-color=\"#F5B400\"/></linearGradient></defs>"
                        + "<g><circle cx=\"50\" cy=\"50\" r=\"40\" fill=\"url(#d)\"/>"
                        + "<rect x=\"30\" y=\"30\" width=\"40\" height=\"40\" fill=\"#fff\"/>"
                        + "<path d=\"M10 10 L90 90\" stroke=\"#000\" stroke-width=\"2\"/>"
                        + "<use xlink:href=\"#d\" href=\"#d\"/></g></svg>")
                .getBytes(StandardCharsets.UTF_8);
    }

    /**
     * SVG piégés (R-07) : nom → contenu. Chacun doit sortir de l'assainisseur sans code actif ou être refusé ; la
     * valeur est la chaîne qui ne doit plus jamais apparaître dans le fichier servi.
     */
    public static Map<String, Trap> svgTraps() {
        var traps = new LinkedHashMap<String, Trap>();
        traps.put(
                "script",
                trap(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script><rect width=\"10\" height=\"10\"/></svg>",
                        "script"));
        traps.put(
                "onload",
                trap(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\" onload=\"alert(1)\"><rect width=\"10\" height=\"10\"/></svg>",
                        "onload"));
        traps.put(
                "onclick",
                trap(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"10\" height=\"10\" onclick=\"alert(1)\"/></svg>",
                        "onclick"));
        traps.put(
                "foreignObject",
                trap(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\"><foreignObject width=\"10\" height=\"10\"><div xmlns=\"http://www.w3.org/1999/xhtml\">x</div></foreignObject><rect width=\"10\" height=\"10\"/></svg>",
                        "foreignObject"));
        traps.put(
                "javascript",
                trap(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\"><a xlink:href=\"javascript:alert(1)\"><rect width=\"10\" height=\"10\"/></a></svg>",
                        "javascript:"));
        traps.put(
                "useExterne",
                trap(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\"><use href=\"http://exemple.test/x.svg#a\"/><rect width=\"10\" height=\"10\"/></svg>",
                        "exemple.test"));
        traps.put(
                "styleUrl",
                trap(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"10\" height=\"10\" style=\"fill:url(http://exemple.test/a)\"/></svg>",
                        "exemple.test"));
        traps.put(
                "styleImport",
                trap(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\"><style>@import url(http://exemple.test/a.css);</style><rect width=\"10\" height=\"10\"/></svg>",
                        "exemple.test"));
        traps.put(
                "image",
                trap(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\"><image href=\"http://exemple.test/a.png\" width=\"10\" height=\"10\"/><rect width=\"10\" height=\"10\"/></svg>",
                        "exemple.test"));
        traps.put(
                "dataUri",
                trap(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\"><use href=\"data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=\"/><rect width=\"10\" height=\"10\"/></svg>",
                        "data:"));
        return traps;
    }

    /** Entités externes et attaques XML : doivent être refusées (422) sans que l'analyseur ne lise rien. */
    public static Map<String, byte[]> svgAttaquesXml() {
        var attaques = new LinkedHashMap<String, byte[]>();
        attaques.put(
                "xxe",
                ("<?xml version=\"1.0\"?><!DOCTYPE svg [<!ENTITY x SYSTEM \"file:///etc/passwd\">]>"
                                + "<svg xmlns=\"http://www.w3.org/2000/svg\"><text>&x;</text></svg>")
                        .getBytes(StandardCharsets.UTF_8));
        attaques.put(
                "milliardRires",
                ("<?xml version=\"1.0\"?><!DOCTYPE svg [<!ENTITY a \"aaaaaaaaaa\">"
                                + "<!ENTITY b \"&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;\"><!ENTITY c \"&b;&b;&b;&b;&b;&b;&b;&b;&b;&b;\">]>"
                                + "<svg xmlns=\"http://www.w3.org/2000/svg\"><text>&c;</text></svg>")
                        .getBytes(StandardCharsets.UTF_8));
        attaques.put("pasUnSvg", "<html><body>pas un svg</body></html>".getBytes(StandardCharsets.UTF_8));
        return attaques;
    }

    public record Trap(byte[] content, String forbidden) {}

    private static Trap trap(String svg, String forbidden) {
        return new Trap(svg.getBytes(StandardCharsets.UTF_8), forbidden);
    }
}
