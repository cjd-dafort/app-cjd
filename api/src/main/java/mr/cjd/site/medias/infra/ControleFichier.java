package mr.cjd.site.medias.infra;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.Set;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import mr.cjd.site.commun.ErreurApi;
import mr.cjd.site.medias.domaine.ErreursMedias;
import mr.cjd.site.medias.domaine.TypeFichier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.unit.DataSize;

/**
 * Premier contrôle d'un fichier reçu (R-06) : poids, type réel par les octets magiques, dimensions lues dans l'en-tête
 * <b>avant</b> tout décodage. Le {@code Content-Type} et l'extension annoncés par le navigateur sont ignorés.
 */
@Component
public class ControleFichier {

    /** Résultat du contrôle : type réel et, hors SVG, dimensions déclarées par l'en-tête. */
    public record Controle(TypeFichier type, int largeur, int hauteur) {}

    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
    private static final Set<String> MARQUES_HEIC =
            Set.of("heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1");

    static {
        LecteursSurs.garantir(); // jamais de décodage WebP natif sur un fichier reçu
    }

    private final DataSize poidsMax;
    private final long pixelsMax;

    ControleFichier(
            @Value("${spring.servlet.multipart.max-file-size}") DataSize poidsMax,
            @Value("${cjd.medias.pixels-max}") long pixelsMax) {
        this.poidsMax = poidsMax;
        this.pixelsMax = pixelsMax;
    }

    /**
     * @throws ErreurApi 413 trop lourd, 415 type refusé (dont HEIC), 422 image illisible ou trop grande
     */
    public Controle controler(byte[] octets) {
        if (octets.length > poidsMax.toBytes()) {
            throw ErreurApi.fichierTropGros(poidsMax);
        }
        var type = reconnaitre(octets);
        if (type == TypeFichier.SVG) {
            return new Controle(type, 0, 0);
        }
        var format = switch (type) {
            case JPEG -> "jpeg";
            case PNG -> "png";
            default -> "webp";
        };
        int[] dimensions = lireDimensions(octets, format);
        if ((long) dimensions[0] * dimensions[1] > pixelsMax) {
            throw ErreursMedias.imageTropGrande(pixelsMax);
        }
        return new Controle(type, dimensions[0], dimensions[1]);
    }

    private static TypeFichier reconnaitre(byte[] o) {
        if (o.length >= 3 && (o[0] & 0xFF) == 0xFF && (o[1] & 0xFF) == 0xD8 && (o[2] & 0xFF) == 0xFF) {
            return TypeFichier.JPEG;
        }
        if (commencePar(o, PNG)) {
            return TypeFichier.PNG;
        }
        if (o.length >= 12 && texte(o, 0, 4).equals("RIFF") && texte(o, 8, 4).equals("WEBP")) {
            return TypeFichier.WEBP;
        }
        if (o.length >= 12 && texte(o, 4, 4).equals("ftyp")) {
            if (MARQUES_HEIC.contains(texte(o, 8, 4))) {
                throw ErreursMedias.heic();
            }
            throw ErreursMedias.typeNonAccepte();
        }
        if (ressembleASvg(o)) {
            return TypeFichier.SVG;
        }
        throw ErreursMedias.typeNonAccepte();
    }

    /** Du texte qui contient une balise {@code <svg} dans ses premiers octets (la racine est vérifiée plus tard). */
    private static boolean ressembleASvg(byte[] o) {
        var debut = new String(o, 0, Math.min(o.length, 2048), StandardCharsets.UTF_8).stripLeading();
        if (debut.startsWith("﻿")) {
            debut = debut.substring(1).stripLeading();
        }
        return debut.startsWith("<") && debut.contains("<svg");
    }

    private static int[] lireDimensions(byte[] octets, String format) {
        try (var flux = ImageIO.createImageInputStream(new ByteArrayInputStream(octets))) {
            Iterator<ImageReader> lecteurs = ImageIO.getImageReadersByFormatName(format);
            while (lecteurs.hasNext()) {
                var lecteur = lecteurs.next();
                try {
                    lecteur.setInput(flux, true, true);
                    return new int[] {lecteur.getWidth(0), lecteur.getHeight(0)};
                } catch (IOException | RuntimeException e) {
                    flux.seek(0); // essayer le lecteur suivant
                } finally {
                    lecteur.dispose();
                }
            }
        } catch (IOException e) {
            // tombe sur le refus ci-dessous
        }
        throw ErreursMedias.imageIllisible();
    }

    private static boolean commencePar(byte[] o, byte[] debut) {
        if (o.length < debut.length) {
            return false;
        }
        for (int i = 0; i < debut.length; i++) {
            if (o[i] != debut[i]) {
                return false;
            }
        }
        return true;
    }

    private static String texte(byte[] o, int debut, int longueur) {
        return new String(o, debut, longueur, StandardCharsets.ISO_8859_1);
    }
}
