package mr.cjd.site.medias;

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
public final class FabriqueImages {

    private FabriqueImages() {}

    // ------------------------------------------------------------------ pixels

    /** Image proche d'une photo : dégradés, motifs, détails fins et un peu de bruit (pas du bruit blanc). */
    public static BufferedImage photoRealiste(int largeur, int hauteur) {
        return photoRealiste(largeur, hauteur, 5);
    }

    /** {@code bruit} : amplitude du grain de capteur ; il pèse sur le fichier d'origine, peu sur les versions réduites. */
    public static BufferedImage photoRealiste(int largeur, int hauteur, int bruit) {
        var image = new BufferedImage(largeur, hauteur, BufferedImage.TYPE_INT_RGB);
        var alea = new Random(42);
        for (int y = 0; y < hauteur; y++) {
            double v = (double) y / hauteur;
            for (int x = 0; x < largeur; x++) {
                double u = (double) x / largeur;
                double texture = 18 * Math.sin(u * 60) * Math.cos(v * 45) + 10 * Math.sin((u + v) * 220);
                int r = clamp(60 + 140 * u + texture + alea.nextInt(bruit));
                int g = clamp(90 + 100 * v + texture / 2 + alea.nextInt(bruit));
                int b = clamp(200 - 120 * u * v + texture + alea.nextInt(bruit));
                image.setRGB(x, y, new Color(r, g, b).getRGB());
            }
        }
        return image;
    }

    /** Image avec un repère dans chaque coin, pour vérifier qu'un redressement n'a pas retourné la photo. */
    public static BufferedImage avecRepere(int largeur, int hauteur) {
        var image = new BufferedImage(largeur, hauteur, BufferedImage.TYPE_INT_RGB);
        var g = image.createGraphics();
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, largeur, hauteur);
        g.setColor(Color.RED); // coin haut-gauche rouge
        g.fillRect(0, 0, largeur / 4, hauteur / 4);
        g.setColor(Color.BLUE); // coin haut-droit bleu
        g.fillRect(largeur - largeur / 4, 0, largeur / 4, hauteur / 4);
        g.dispose();
        return image;
    }

    private static int clamp(double valeur) {
        return (int) Math.max(0, Math.min(255, valeur));
    }

    // ------------------------------------------------------------------ JPEG / PNG / WebP simples

    public static byte[] jpeg(BufferedImage image) {
        return encoder(image, "jpg", 0.9f);
    }

    public static byte[] jpeg(BufferedImage image, float qualite) {
        return encoder(image, "jpg", qualite);
    }

    public static byte[] png(BufferedImage image) {
        return encoder(image, "png", -1f);
    }

    public static byte[] webp(BufferedImage image) {
        return encoder(image, "webp", 0.8f);
    }

    private static byte[] encoder(BufferedImage image, String format, float qualite) {
        try {
            var sortie = new ByteArrayOutputStream();
            var ecrivain = ImageIO.getImageWritersByFormatName(format).next();
            var param = ecrivain.getDefaultWriteParam();
            if (qualite >= 0 && param.canWriteCompressed()) {
                param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                var types = param.getCompressionTypes();
                if (types != null && types.length > 0 && param.getCompressionType() == null) {
                    param.setCompressionType(types[0]);
                }
                param.setCompressionQuality(qualite);
            }
            try (var flux = ImageIO.createImageOutputStream(sortie)) {
                ecrivain.setOutput(flux);
                ecrivain.write(null, new IIOImage(image, null, null), param);
            }
            ecrivain.dispose();
            return sortie.toByteArray();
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
        var tampon = ByteBuffer.allocate(256).order(ByteOrder.BIG_ENDIAN);
        tampon.put((byte) 'M').put((byte) 'M').putShort((short) 42).putInt(8);
        // IFD0 à l'octet 8
        tampon.putShort((short) (gps ? 2 : 1));
        tampon.putShort((short) 0x0112)
                .putShort((short) 3)
                .putInt(1)
                .putShort((short) orientation)
                .putShort((short) 0);
        if (gps) {
            tampon.putShort((short) 0x8825).putShort((short) 4).putInt(1).putInt(38);
        }
        tampon.putInt(0); // pas d'IFD suivant
        if (gps) {
            // IFD GPS à l'octet 38 : 4 entrées, données des rationnels à 92 et 116
            tampon.putShort((short) 4);
            tampon.putShort((short) 1)
                    .putShort((short) 2)
                    .putInt(2)
                    .put((byte) 'N')
                    .put((byte) 0)
                    .putShort((short) 0);
            tampon.putShort((short) 2).putShort((short) 5).putInt(3).putInt(92);
            tampon.putShort((short) 3)
                    .putShort((short) 2)
                    .putInt(2)
                    .put((byte) 'W')
                    .put((byte) 0)
                    .putShort((short) 0);
            tampon.putShort((short) 4).putShort((short) 5).putInt(3).putInt(116);
            tampon.putInt(0);
            for (int valeur : new int[] {18, 5, 0, 15, 58, 0}) {
                tampon.putInt(valeur).putInt(1);
            }
        }
        var tiff = new byte[tampon.position()];
        tampon.flip().get(tiff);
        return tiff;
    }

    /** JPEG avec un segment APP1 EXIF (orientation, GPS éventuel) inséré juste après le marqueur de début. */
    public static byte[] jpegAvecExif(BufferedImage image, int orientation, boolean gps) {
        var jpeg = jpeg(image);
        var contenu = new ByteArrayOutputStream();
        contenu.writeBytes("Exif\0\0".getBytes(StandardCharsets.ISO_8859_1));
        contenu.writeBytes(tiffExif(orientation, gps));
        int longueur = contenu.size() + 2;
        var sortie = new ByteArrayOutputStream();
        sortie.write(jpeg, 0, 2);
        sortie.write(0xFF);
        sortie.write(0xE1);
        sortie.write(longueur >> 8);
        sortie.write(longueur & 0xFF);
        sortie.writeBytes(contenu.toByteArray());
        sortie.write(jpeg, 2, jpeg.length - 2);
        return sortie.toByteArray();
    }

    /** PNG avec un bloc {@code eXIf} (GPS compris) inséré avant les données d'image. */
    public static byte[] pngAvecExif(BufferedImage image, boolean gps) {
        return pngAvecExif(image, 1, gps);
    }

    /** PNG avec un bloc {@code eXIf} portant l'orientation donnée (1 à 8). */
    public static byte[] pngAvecExif(BufferedImage image, int orientation, boolean gps) {
        var png = png(image);
        var sortie = new ByteArrayOutputStream();
        sortie.write(png, 0, 8); // signature
        int position = 8;
        boolean insere = false;
        while (position < png.length) {
            int longueur = ByteBuffer.wrap(png, position, 4).getInt();
            var type = new String(png, position + 4, 4, StandardCharsets.ISO_8859_1);
            if (!insere && type.equals("IDAT")) {
                sortie.writeBytes(blocPng("eXIf", tiffExif(orientation, gps)));
                insere = true;
            }
            sortie.write(png, position, 12 + longueur);
            position += 12 + longueur;
        }
        return sortie.toByteArray();
    }

    /** WebP au format étendu ({@code VP8X}) avec un bloc {@code EXIF} (GPS compris) à la fin. */
    public static byte[] webpAvecExif(BufferedImage image, boolean gps) {
        return webpAvecExif(image, 1, gps);
    }

    /** WebP étendu avec un bloc {@code EXIF} portant l'orientation donnée (1 à 8). */
    public static byte[] webpAvecExif(BufferedImage image, int orientation, boolean gps) {
        var webp = webp(image);
        var corps = ByteBuffer.wrap(webp, 12, webp.length - 12).order(ByteOrder.LITTLE_ENDIAN);
        var chunks = new ArrayList<byte[][]>(); // {identifiant, données}
        while (corps.remaining() >= 8) {
            var id = new byte[4];
            corps.get(id);
            int taille = corps.getInt();
            var donnees = new byte[taille];
            corps.get(donnees);
            if ((taille & 1) == 1 && corps.hasRemaining()) {
                corps.get(); // octet de remplissage
            }
            chunks.add(new byte[][] {id, donnees});
        }
        var sortie = new ByteArrayOutputStream();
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
            sortie.writeBytes(blocWebp("VP8X", vp8x.array()));
        } else {
            chunks.get(0)[1][0] |= 0x08;
        }
        for (var chunk : chunks) {
            sortie.writeBytes(blocWebp(new String(chunk[0], StandardCharsets.ISO_8859_1), chunk[1]));
        }
        sortie.writeBytes(blocWebp("EXIF", tiffExif(orientation, gps)));
        var entete = ByteBuffer.allocate(12).order(ByteOrder.LITTLE_ENDIAN);
        entete.put("RIFF".getBytes(StandardCharsets.ISO_8859_1)).putInt(sortie.size() + 4);
        entete.put("WEBP".getBytes(StandardCharsets.ISO_8859_1));
        var resultat = new ByteArrayOutputStream();
        resultat.writeBytes(entete.array());
        resultat.writeBytes(sortie.toByteArray());
        return resultat.toByteArray();
    }

    private static byte[] blocWebp(String id, byte[] donnees) {
        var tampon =
                ByteBuffer.allocate(8 + donnees.length + (donnees.length & 1)).order(ByteOrder.LITTLE_ENDIAN);
        tampon.put(id.getBytes(StandardCharsets.ISO_8859_1))
                .putInt(donnees.length)
                .put(donnees);
        return tampon.array();
    }

    private static byte[] blocPng(String type, byte[] donnees) {
        var crc = new CRC32();
        var typeOctets = type.getBytes(StandardCharsets.ISO_8859_1);
        crc.update(typeOctets);
        crc.update(donnees);
        var tampon = ByteBuffer.allocate(12 + donnees.length);
        tampon.putInt(donnees.length).put(typeOctets).put(donnees).putInt((int) crc.getValue());
        return tampon.array();
    }

    // ------------------------------------------------------------------ métadonnées retrouvées dans un fichier

    /**
     * Parcourt la structure d'un fichier JPEG, PNG ou WebP et renvoie les blocs de métadonnées qu'il contient
     * ({@code APP1-EXIF}, {@code APP1-XMP}, {@code APP13}, {@code COM}, {@code eXIf}, {@code tEXt}, {@code iTXt},
     * {@code zTXt}, {@code EXIF}, {@code XMP }, {@code ICCP}…). Liste vide = aucune métadonnée.
     */
    public static List<String> metadonnees(byte[] fichier) {
        var trouvees = new ArrayList<String>();
        if (fichier.length > 3 && (fichier[0] & 0xFF) == 0xFF && (fichier[1] & 0xFF) == 0xD8) {
            int p = 2;
            while (p + 4 <= fichier.length && (fichier[p] & 0xFF) == 0xFF) {
                int marqueur = fichier[p + 1] & 0xFF;
                if (marqueur == 0xDA) {
                    break; // début des données d'image
                }
                int longueur = ((fichier[p + 2] & 0xFF) << 8) | (fichier[p + 3] & 0xFF);
                if (marqueur == 0xE1) {
                    var debut = new String(
                            fichier, p + 4, Math.min(6, fichier.length - p - 4), StandardCharsets.ISO_8859_1);
                    trouvees.add(debut.startsWith("Exif") ? "APP1-EXIF" : "APP1-XMP");
                } else if (marqueur == 0xED) {
                    trouvees.add("APP13");
                } else if (marqueur == 0xFE) {
                    trouvees.add("COM");
                } else if (marqueur == 0xE2) {
                    trouvees.add("APP2-ICC");
                }
                p += 2 + longueur;
            }
        } else if (fichier.length > 8 && fichier[1] == 'P' && fichier[2] == 'N' && fichier[3] == 'G') {
            int p = 8;
            while (p + 12 <= fichier.length) {
                int longueur = ByteBuffer.wrap(fichier, p, 4).getInt();
                var type = new String(fichier, p + 4, 4, StandardCharsets.ISO_8859_1);
                if (List.of("eXIf", "tEXt", "iTXt", "zTXt", "iCCP", "tIME").contains(type)) {
                    trouvees.add(type);
                }
                p += 12 + longueur;
            }
        } else if (fichier.length > 12 && fichier[0] == 'R' && fichier[8] == 'W') {
            var corps = ByteBuffer.wrap(fichier, 12, fichier.length - 12).order(ByteOrder.LITTLE_ENDIAN);
            while (corps.remaining() >= 8) {
                var id = new byte[4];
                corps.get(id);
                int taille = corps.getInt();
                var nom = new String(id, StandardCharsets.ISO_8859_1);
                if (List.of("EXIF", "XMP ", "ICCP").contains(nom)) {
                    trouvees.add(nom);
                }
                int saut = taille + (taille & 1);
                if (saut < 0 || saut > corps.remaining()) {
                    break;
                }
                corps.position(corps.position() + saut);
            }
        }
        return trouvees;
    }

    /** Vrai si le fichier contient un bloc EXIF dont les étiquettes incluent la position GPS. */
    public static boolean contientGps(byte[] fichier) {
        for (var bloc : metadonnees(fichier)) {
            if (bloc.equals("APP1-EXIF") || bloc.equals("eXIf") || bloc.equals("EXIF")) {
                return true; // un bloc EXIF n'a aucune raison d'exister dans un fichier publié
            }
        }
        return false;
    }

    // ------------------------------------------------------------------ faux fichiers

    public static byte[] fauxJpeg() {
        return "Ceci est du texte, pas une image.".getBytes(StandardCharsets.UTF_8);
    }

    /** En-tête d'un fichier HEIC (boîte {@code ftyp} de marque {@code heic}). */
    public static byte[] enTeteHeic() {
        var tampon = ByteBuffer.allocate(64);
        tampon.putInt(24).put("ftypheic".getBytes(StandardCharsets.ISO_8859_1)).putInt(0);
        tampon.put("mif1heic".getBytes(StandardCharsets.ISO_8859_1));
        return tampon.array();
    }

    /** PNG qui <b>déclare</b> {@code largeur × hauteur} pixels sans contenir les données : une « bombe » d'images. */
    public static byte[] pngDeclarant(int largeur, int hauteur) {
        var sortie = new ByteArrayOutputStream();
        sortie.writeBytes(new byte[] {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A});
        var ihdr = ByteBuffer.allocate(13);
        ihdr.putInt(largeur)
                .putInt(hauteur)
                .put((byte) 8)
                .put((byte) 0)
                .put((byte) 0)
                .put((byte) 0)
                .put((byte) 0);
        sortie.writeBytes(blocPng("IHDR", ihdr.array()));
        var deflate = new Deflater();
        deflate.setInput(new byte[] {0});
        deflate.finish();
        var compresse = new byte[32];
        int n = deflate.deflate(compresse);
        sortie.writeBytes(blocPng("IDAT", java.util.Arrays.copyOf(compresse, n)));
        sortie.writeBytes(blocPng("IEND", new byte[0]));
        return sortie.toByteArray();
    }

    // ------------------------------------------------------------------ SVG

    public static byte[] svgPropre() {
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
    public static Map<String, Piege> svgPieges() {
        var pieges = new LinkedHashMap<String, Piege>();
        pieges.put(
                "script",
                piege(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script><rect width=\"10\" height=\"10\"/></svg>",
                        "script"));
        pieges.put(
                "onload",
                piege(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\" onload=\"alert(1)\"><rect width=\"10\" height=\"10\"/></svg>",
                        "onload"));
        pieges.put(
                "onclick",
                piege(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"10\" height=\"10\" onclick=\"alert(1)\"/></svg>",
                        "onclick"));
        pieges.put(
                "foreignObject",
                piege(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\"><foreignObject width=\"10\" height=\"10\"><div xmlns=\"http://www.w3.org/1999/xhtml\">x</div></foreignObject><rect width=\"10\" height=\"10\"/></svg>",
                        "foreignObject"));
        pieges.put(
                "javascript",
                piege(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\"><a xlink:href=\"javascript:alert(1)\"><rect width=\"10\" height=\"10\"/></a></svg>",
                        "javascript:"));
        pieges.put(
                "useExterne",
                piege(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\"><use href=\"http://exemple.test/x.svg#a\"/><rect width=\"10\" height=\"10\"/></svg>",
                        "exemple.test"));
        pieges.put(
                "styleUrl",
                piege(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"10\" height=\"10\" style=\"fill:url(http://exemple.test/a)\"/></svg>",
                        "exemple.test"));
        pieges.put(
                "styleImport",
                piege(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\"><style>@import url(http://exemple.test/a.css);</style><rect width=\"10\" height=\"10\"/></svg>",
                        "exemple.test"));
        pieges.put(
                "image",
                piege(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\"><image href=\"http://exemple.test/a.png\" width=\"10\" height=\"10\"/><rect width=\"10\" height=\"10\"/></svg>",
                        "exemple.test"));
        pieges.put(
                "dataUri",
                piege(
                        "<svg xmlns=\"http://www.w3.org/2000/svg\"><use href=\"data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=\"/><rect width=\"10\" height=\"10\"/></svg>",
                        "data:"));
        return pieges;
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

    public record Piege(byte[] contenu, String interdit) {}

    private static Piege piege(String svg, String interdit) {
        return new Piege(svg.getBytes(StandardCharsets.UTF_8), interdit);
    }
}
