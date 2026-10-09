package mr.cjd.site.parametres.infra;

import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import javax.imageio.ImageIO;
import mr.cjd.site.commun.ErreurApi;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Prépare le logo téléversé (R-05) : type réel vérifié par les octets magiques (PNG ou JPEG seulement), image relue
 * puis <strong>réencodée en PNG</strong> (métadonnées et contenu parasite supprimés), plus grand côté réduit à 1024 px.
 */
@Component
public class TraitementLogo {

    static final int COTE_MAX = 1024;
    /** Garde-fou contre les images « bombes » (peu d'octets, énormément de pixels) : refus avant de décoder. */
    private static final long PIXELS_MAX = 16_000_000L;

    /** Au plus deux décodages à la fois : un envoi massif ne peut pas saturer la mémoire (revue sécurité). */
    private final java.util.concurrent.Semaphore decodages = new java.util.concurrent.Semaphore(2);

    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
    private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};

    /** @return le PNG à enregistrer ; @throws ErreurApi 422 si le fichier n'est pas un PNG ou un JPEG lisible */
    public byte[] traiter(byte[] octets) {
        if (!commencePar(octets, PNG) && !commencePar(octets, JPEG)) {
            throw refus("Le logo doit être une image PNG ou JPEG.");
        }
        if (!decodages.tryAcquire()) {
            throw ErreurApi.tropDeDemandes(5);
        }
        try {
            return decoder(octets);
        } finally {
            decodages.release();
        }
    }

    private byte[] decoder(byte[] octets) {
        try (var entree = ImageIO.createImageInputStream(new ByteArrayInputStream(octets))) {
            var lecteurs = ImageIO.getImageReaders(entree);
            if (!lecteurs.hasNext()) {
                throw refus("Ce fichier n'est pas une image lisible.");
            }
            var lecteur = lecteurs.next();
            try {
                lecteur.setInput(entree, true, true);
                if ((long) lecteur.getWidth(0) * lecteur.getHeight(0) > PIXELS_MAX) {
                    throw refus("L'image est trop grande (16 millions de pixels au maximum).");
                }
                var image = lecteur.read(0);
                return versPng(reduire(image));
            } finally {
                lecteur.dispose();
            }
        } catch (IOException | RuntimeException e) {
            if (e instanceof ErreurApi erreur) {
                throw erreur;
            }
            throw refus("Ce fichier n'est pas une image lisible.");
        }
    }

    private static BufferedImage reduire(BufferedImage image) {
        var plusGrand = Math.max(image.getWidth(), image.getHeight());
        // Toujours redessiner en ARGB : supprime les profils et les modes d'image que PNG ne sait pas écrire.
        double echelle = plusGrand > COTE_MAX ? (double) COTE_MAX / plusGrand : 1.0;
        int largeur = Math.max(1, (int) Math.round(image.getWidth() * echelle));
        int hauteur = Math.max(1, (int) Math.round(image.getHeight() * echelle));
        var resultat = new BufferedImage(largeur, hauteur, BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = resultat.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.drawImage(image, 0, 0, largeur, hauteur, null);
        } finally {
            g.dispose();
        }
        return resultat;
    }

    private static byte[] versPng(BufferedImage image) throws IOException {
        var sortie = new ByteArrayOutputStream();
        if (!ImageIO.write(image, "png", sortie)) {
            throw refus("Ce fichier n'est pas une image lisible.");
        }
        return sortie.toByteArray();
    }

    private static boolean commencePar(byte[] octets, byte[] signature) {
        if (octets == null || octets.length < signature.length) {
            return false;
        }
        for (int i = 0; i < signature.length; i++) {
            if (octets[i] != signature[i]) {
                return false;
            }
        }
        return true;
    }

    private static ErreurApi refus(String detail) {
        return new ErreurApi(HttpStatus.UNPROCESSABLE_CONTENT, "Logo invalide", detail);
    }
}
