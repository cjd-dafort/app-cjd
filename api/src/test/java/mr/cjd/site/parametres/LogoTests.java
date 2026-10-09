package mr.cjd.site.parametres;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.regex.Pattern;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** Logo de l'association : téléversement, réencodage, refus, conservation de l'ancien (R-05). */
class LogoTests extends ParametresIntegrationTest {

    private static byte[] image(String format, int largeur, int hauteur) throws Exception {
        var image = new BufferedImage(largeur, hauteur, BufferedImage.TYPE_INT_RGB);
        var g = image.createGraphics();
        g.setColor(new Color(10, 42, 94));
        g.fillRect(0, 0, largeur, hauteur);
        g.dispose();
        var sortie = new ByteArrayOutputStream();
        ImageIO.write(image, format, sortie);
        return sortie.toByteArray();
    }

    private String cleDuLogo() {
        return valeurEnBase("logo");
    }

    @Test
    void unLogoValideEstReencodeEtRedimensionne() throws Exception {
        var admin = admin();

        var reponse = admin.postFichier(
                "/api/admin/parametres/logo", "fichier", "logo.png", "image/png", image("png", 2000, 1000));

        assertStatut(reponse, HttpStatus.OK);
        var cle = cleDuLogo();
        assertThat(cle).matches("logo/[0-9a-f-]{36}\\.png");
        // Réponse : la clé de stockage ; l'API publique donne l'URL publique du fichier.
        assertThat(publics("fr").corps()).contains("\"logo\":{\"valeur\":\"/media/" + cle + "\"}");
        var fichier = MEDIAS.resolve(cle);
        assertThat(fichier).exists();
        var relu = ImageIO.read(new ByteArrayInputStream(Files.readAllBytes(fichier)));
        assertThat(relu.getWidth()).isEqualTo(1024); // plus grand côté ramené à 1024 px, proportions conservées
        assertThat(relu.getHeight()).isEqualTo(512);
        assertThat(Files.readAllBytes(fichier)).startsWith((byte) 0x89, (byte) 'P', (byte) 'N', (byte) 'G');
    }

    @Test
    void unJpegEstAccepteEtConvertiEnPng() throws Exception {
        var admin = admin();

        var reponse = admin.postFichier(
                "/api/admin/parametres/logo", "fichier", "logo.jpg", "image/jpeg", image("jpg", 300, 300));

        assertStatut(reponse, HttpStatus.OK);
        assertThat(Files.readAllBytes(MEDIAS.resolve(cleDuLogo())))
                .startsWith((byte) 0x89, (byte) 'P', (byte) 'N', (byte) 'G');
    }

    @Test
    void remplacerLeLogoSupprimeLAncienFichier() throws Exception {
        var admin = admin();
        admin.postFichier("/api/admin/parametres/logo", "fichier", "a.png", "image/png", image("png", 100, 100));
        var ancienne = cleDuLogo();

        assertStatut(
                admin.postFichier(
                        "/api/admin/parametres/logo", "fichier", "b.png", "image/png", image("png", 120, 120)),
                HttpStatus.OK);

        assertThat(cleDuLogo()).isNotEqualTo(ancienne);
        assertThat(MEDIAS.resolve(ancienne)).doesNotExist();
        assertThat(MEDIAS.resolve(cleDuLogo())).exists();
    }

    @Test
    void unLogoNonImageOuTropLourdEstRefuseEtLAncienEstConserve() throws Exception {
        var admin = admin();
        admin.postFichier("/api/admin/parametres/logo", "fichier", "ok.png", "image/png", image("png", 100, 100));
        var conservee = cleDuLogo();

        // Du texte renommé en .png.
        var texte = admin.postFichier(
                "/api/admin/parametres/logo",
                "fichier",
                "faux.png",
                "image/png",
                "pas une image".getBytes(StandardCharsets.UTF_8));
        assertStatut(texte, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(texte.corps()).contains("Le logo doit être une image PNG ou JPEG.");

        // Un SVG est refusé : le nettoyage de SVG n'est pas pris en charge (R-05).
        var svg = admin.postFichier(
                "/api/admin/parametres/logo",
                "fichier",
                "logo.svg",
                "image/svg+xml",
                "<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>"
                        .getBytes(StandardCharsets.UTF_8));
        assertStatut(svg, HttpStatus.UNPROCESSABLE_CONTENT);

        // Début de PNG valide mais contenu tronqué.
        var tronque = image("png", 100, 100);
        var coupe = admin.postFichier(
                "/api/admin/parametres/logo",
                "fichier",
                "coupe.png",
                "image/png",
                java.util.Arrays.copyOf(tronque, 40));
        assertStatut(coupe, HttpStatus.UNPROCESSABLE_CONTENT);

        // Plus de 2 Mo.
        var gros = new byte[3 * 1024 * 1024];
        System.arraycopy(image("png", 10, 10), 0, gros, 0, 8);
        assertStatut(
                admin.postFichier("/api/admin/parametres/logo", "fichier", "gros.png", "image/png", gros),
                HttpStatus.CONTENT_TOO_LARGE);

        assertThat(cleDuLogo()).isEqualTo(conservee);
        assertThat(MEDIAS.resolve(conservee)).exists();
    }

    @Test
    void unLogoDeTroisMoEstRefuse() throws Exception {
        var admin = admin();
        var gros = new byte[3 * 1024 * 1024];
        System.arraycopy(image("png", 10, 10), 0, gros, 0, 8);

        var reponse = admin.postFichier("/api/admin/parametres/logo", "fichier", "gros.png", "image/png", gros);

        assertStatut(reponse, HttpStatus.CONTENT_TOO_LARGE);
        // Le message reste « 2 Mo » pour le logo, même si la limite générale des médias est de 15 Mo.
        assertThat(reponse.corps()).contains("Le fichier dépasse 2 Mo");
        assertThat(cleDuLogo()).isNull();
    }

    @Test
    void uneImageAuxTresNombreusPixelsEstRefuseeAvantDecodage() throws Exception {
        var admin = admin();
        // 4100 × 4100 = 16,8 millions de pixels : très compressible (quelques Ko) mais refusée.
        var image = new BufferedImage(4100, 4100, BufferedImage.TYPE_BYTE_GRAY);
        var sortie = new ByteArrayOutputStream();
        ImageIO.write(image, "png", sortie);
        assertThat(sortie.size()).isLessThan(2 * 1024 * 1024);

        var reponse = admin.postFichier(
                "/api/admin/parametres/logo", "fichier", "bombe.png", "image/png", sortie.toByteArray());

        assertStatut(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(reponse.corps()).contains("trop grande");
        assertThat(cleDuLogo()).isNull();
    }

    @Test
    void unEditeurRecoitToujours403MemeAvecUnFichierTropLourd() {
        var editeur = sessionOuverte("EDITEUR").navigateur();

        var reponse = editeur.postFichier(
                "/api/admin/parametres/logo", "fichier", "gros.png", "image/png", new byte[3 * 1024 * 1024]);

        assertThat(reponse.statut()).isEqualTo(403);
    }

    @Test
    void sansSessionOuEnEditeurLeTeleversementEstRefuse() throws Exception {
        var octets = image("png", 50, 50);

        assertThat(navigateur()
                        .postFichier("/api/admin/parametres/logo", "fichier", "a.png", "image/png", octets)
                        .statut())
                .isEqualTo(401);
        var editeur = sessionOuverte("EDITEUR").navigateur();
        assertThat(editeur.postFichier("/api/admin/parametres/logo", "fichier", "a.png", "image/png", octets)
                        .statut())
                .isEqualTo(403);
        assertThat(cleDuLogo()).isNull();
    }

    @Test
    void lesNomsDeFichierNInfluentPasSurLaCleDeStockage() throws Exception {
        var admin = admin();

        admin.postFichier(
                "/api/admin/parametres/logo", "fichier", "../../etc/passwd.png", "image/png", image("png", 50, 50));

        assertThat(cleDuLogo()).matches(Pattern.compile("logo/[0-9a-f-]{36}\\.png"));
    }
}
