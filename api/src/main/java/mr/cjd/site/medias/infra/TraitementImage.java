package mr.cjd.site.medias.infra;

import java.awt.Color;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import mr.cjd.site.commun.ErreurApi;
import mr.cjd.site.medias.domaine.Emplacement;
import mr.cjd.site.medias.domaine.ErreursMedias;
import mr.cjd.site.medias.domaine.Recadrage;
import mr.cjd.site.medias.domaine.TypeFichier;
import net.coobird.thumbnailator.Thumbnails;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Traitement des photos (R-05, R-06, R-09) : redressement selon l'orientation EXIF, conversion en sRGB,
 * réencodage <b>sans aucune métadonnée</b> de l'original conservé en privé, fabrication des versions 480 / 960 /
 * 1600 px en WebP et JPEG à partir de la zone recadrée, sans jamais agrandir. Un seul traitement à la fois : la
 * mémoire du tas ne supporte pas deux décodages de 40 Mpx.
 */
@Component
public class TraitementImage {

    private static final org.slf4j.Logger JOURNAL = org.slf4j.LoggerFactory.getLogger(TraitementImage.class);

    /** Largeurs servies, en pixels (FR-003). */
    static final int[] LARGEURS = {480, 960, 1600};

    /** Un fichier servi : ses octets et ses dimensions réelles. */
    public record VarianteGeneree(int largeur, int hauteur, String format, byte[] octets) {}

    /** Résultat d'un envoi : original redressé et nettoyé, ses dimensions, et les versions du recadrage par défaut. */
    public record Traitee(
            byte[] original,
            byte[] apercu,
            String extensionOriginal,
            int largeur,
            int hauteur,
            List<VarianteGeneree> variantes) {}

    static {
        LecteursSurs.garantir(); // jamais de décodage WebP natif sur un fichier reçu
    }

    private final Semaphore permis = new Semaphore(1);
    private final float qualiteWebp;
    private final float qualiteJpeg;
    private final float qualiteOriginal;

    TraitementImage(
            @Value("${cjd.medias.qualite-webp}") int qualiteWebp,
            @Value("${cjd.medias.qualite-jpeg}") int qualiteJpeg,
            @Value("${cjd.medias.qualite-original}") int qualiteOriginal) {
        this.qualiteWebp = qualiteWebp / 100f;
        this.qualiteJpeg = qualiteJpeg / 100f;
        this.qualiteOriginal = qualiteOriginal / 100f;
    }

    /**
     * Décode, redresse, nettoie et décline une photo envoyée.
     *
     * @throws ErreurApi 422 si l'image est illisible ; 429 si un autre traitement dure depuis plus de 5 s
     */
    public Traitee traiter(byte[] octets, TypeFichier type, Emplacement emplacement) {
        return exclusif(() -> {
            var image = versSrgb(redresser(octets, type));
            boolean transparence = image.getColorModel().hasAlpha();
            var original =
                    transparence ? ecrire(image, "png", -1f, false) : ecrire(image, "jpg", qualiteOriginal, false);
            var zone = Recadrage.centre(emplacement, image.getWidth(), image.getHeight());
            var variantes = fabriquer(image, zone);
            return new Traitee(
                    original,
                    apercuComplet(image),
                    transparence ? "png" : "jpg",
                    image.getWidth(),
                    image.getHeight(),
                    variantes);
        });
    }

    /** La photo entière en JPEG de 960 px au plus (jamais agrandie), pour l'écran de recadrage. */
    private byte[] apercuComplet(BufferedImage image) {
        var reduite = image.getWidth() > LARGEURS[1] ? redimensionner(image, LARGEURS[1]) : image;
        return ecrire(sansTransparence(reduite), "jpg", qualiteJpeg, true);
    }

    /** Refabrique les versions d'un recadrage à partir de l'original conservé (US3, jamais depuis une ancienne version). */
    public List<VarianteGeneree> regenerer(byte[] original, Recadrage zone) {
        return exclusif(() -> {
            try {
                var image = ImageIO.read(new ByteArrayInputStream(original));
                if (image == null) {
                    throw ErreursMedias.imageIllisible();
                }
                return fabriquer(versSrgb(image), zone);
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        });
    }

    // ------------------------------------------------------------------ décodage

    private BufferedImage redresser(byte[] octets, TypeFichier type) {
        try {
            BufferedImage image;
            if (type == TypeFichier.JPEG) {
                // Thumbnailator lit l'orientation EXIF et redresse l'image à la lecture.
                image = Thumbnails.of(new ByteArrayInputStream(octets))
                        .scale(1.0)
                        .asBufferedImage();
            } else {
                image = ImageIO.read(new ByteArrayInputStream(octets));
                if (image != null) {
                    // PNG et WebP : ImageIO ignore l'orientation EXIF, qui sera supprimée plus loin (FR-004).
                    image = OrientationExif.appliquer(image, OrientationExif.lire(octets, type));
                }
            }
            if (image == null) {
                throw ErreursMedias.imageIllisible();
            }
            return image;
        } catch (IOException | RuntimeException e) {
            if (e instanceof ErreurApi erreur) {
                throw erreur;
            }
            throw ErreursMedias.imageIllisible();
        }
    }

    /** Ramène l'image en sRGB (INT_RGB ou INT_ARGB) : un profil large, comme Display P3, est converti avant d'être perdu. */
    private static BufferedImage versSrgb(BufferedImage image) {
        boolean alpha = image.getColorModel().hasAlpha();
        int voulu = alpha ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB;
        if (image.getType() == voulu && image.getColorModel().getColorSpace().isCS_sRGB()) {
            return image;
        }
        var copie = new BufferedImage(image.getWidth(), image.getHeight(), voulu);
        var g = copie.createGraphics();
        g.drawImage(image, 0, 0, null);
        g.dispose();
        return copie;
    }

    // ------------------------------------------------------------------ versions

    private List<VarianteGeneree> fabriquer(BufferedImage image, Recadrage zone) {
        var coupe = image.getSubimage(zone.x(), zone.y(), zone.l(), zone.h());
        var largeurs = new ArrayList<Integer>();
        for (int largeur : LARGEURS) {
            if (largeur <= zone.l()) {
                largeurs.add(largeur);
            }
        }
        if (largeurs.isEmpty()) {
            largeurs.add(zone.l()); // zone plus étroite que 480 px : une seule version, à sa largeur
        }
        var variantes = new ArrayList<VarianteGeneree>();
        for (int largeur : largeurs) {
            var reduite = largeur == zone.l() ? coupe : redimensionner(coupe, largeur);
            variantes.add(new VarianteGeneree(
                    reduite.getWidth(), reduite.getHeight(), "webp", ecrire(reduite, "webp", qualiteWebp, false)));
            variantes.add(new VarianteGeneree(
                    reduite.getWidth(),
                    reduite.getHeight(),
                    "jpg",
                    ecrire(sansTransparence(reduite), "jpg", qualiteJpeg, true)));
        }
        return variantes;
    }

    private static BufferedImage redimensionner(BufferedImage image, int largeur) {
        try {
            return Thumbnails.of(image).width(largeur).asBufferedImage();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Le JPEG n'a pas de transparence : on pose l'image sur un fond blanc. */
    private static BufferedImage sansTransparence(BufferedImage image) {
        if (!image.getColorModel().hasAlpha()) {
            return image;
        }
        var fond = new BufferedImage(image.getWidth(), image.getHeight(), BufferedImage.TYPE_INT_RGB);
        var g = fond.createGraphics();
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, fond.getWidth(), fond.getHeight());
        g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        g.drawImage(image, 0, 0, null);
        g.dispose();
        return fond;
    }

    // ------------------------------------------------------------------ encodage (aucune métadonnée écrite)

    private static byte[] ecrire(BufferedImage image, String format, float qualite, boolean progressif) {
        var ecrivains = ImageIO.getImageWritersByFormatName(format);
        if (!ecrivains.hasNext()) {
            throw new IllegalStateException("Aucun écrivain d'images pour le format " + format);
        }
        var ecrivain = ecrivains.next();
        try {
            var param = ecrivain.getDefaultWriteParam();
            if (qualite >= 0 && param.canWriteCompressed()) {
                param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                var types = param.getCompressionTypes();
                if (types != null && types.length > 0) {
                    param.setCompressionType(choisirType(types));
                }
                param.setCompressionQuality(qualite);
            }
            if (progressif && param.canWriteProgressive()) {
                param.setProgressiveMode(ImageWriteParam.MODE_DEFAULT);
            }
            var sortie = new ByteArrayOutputStream();
            try (var flux = ImageIO.createImageOutputStream(sortie)) {
                ecrivain.setOutput(flux);
                // Aucune métadonnée transmise : ni EXIF, ni XMP, ni GPS, ni miniature (SC-002).
                ecrivain.write(null, new IIOImage(image, null, null), param);
            }
            return sortie.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        } finally {
            ecrivain.dispose();
        }
    }

    /** Le WebP propose « Lossy » et « Lossless » : on veut la compression avec pertes. */
    private static String choisirType(String[] types) {
        for (var type : types) {
            if (type.equalsIgnoreCase("Lossy")) {
                return type;
            }
        }
        return types[0];
    }

    // ------------------------------------------------------------------ un seul traitement à la fois

    private final ThreadLocal<Boolean> permisDetenu = ThreadLocal.withInitial(() -> false);

    /**
     * Exécute un travail d'image <b>seul</b> : un seul décodage à la fois dans toute l'API (le tas ne supporte pas deux
     * photos de 40 Mpx). L'appelant prend le permis <b>avant</b> de lire le fichier envoyé ; {@link #traiter} et
     * {@link #regenerer} le réclament aussi, sans attendre s'il est déjà détenu par le même fil. Un manque de mémoire
     * (qui n'est pas une {@code RuntimeException}) devient un 503 au lieu de faire tomber l'API.
     *
     * @throws ErreurApi 429 si un autre traitement dure depuis plus de 5 s ; 503 en cas de manque de mémoire
     */
    public <T> T exclusif(java.util.function.Supplier<T> travail) {
        if (permisDetenu.get()) {
            return travail.get();
        }
        try {
            if (!permis.tryAcquire(5, TimeUnit.SECONDS)) {
                throw ErreurApi.tropDeDemandes(5);
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw ErreurApi.tropDeDemandes(5);
        }
        permisDetenu.set(true);
        try {
            return travail.get();
        } catch (OutOfMemoryError e) {
            JOURNAL.error("Mémoire insuffisante pour traiter une image", e);
            throw ErreursMedias.serveurSurcharge();
        } finally {
            permisDetenu.set(false);
            permis.release();
        }
    }
}
