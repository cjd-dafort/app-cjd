package mr.cjd.site.medias.infra;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import mr.cjd.site.commun.ErreurApi;
import mr.cjd.site.medias.FabriqueImages;
import mr.cjd.site.medias.domaine.TypeFichier;
import org.junit.jupiter.api.Test;
import org.springframework.util.unit.DataSize;

/** Contrôle d'un fichier reçu : type réel par les octets, poids, pixels, avant tout décodage (R-06). */
class ControleFichierTests {

    private final ControleFichier controle = new ControleFichier(DataSize.ofMegabytes(15), 40_000_000L);
    private final java.awt.image.BufferedImage image = FabriqueImages.avecRepere(120, 80);

    private ErreurApi refus(byte[] octets) {
        var attrape = new ErreurApi[1];
        assertThatThrownBy(() -> controle.controler(octets))
                .isInstanceOfSatisfying(ErreurApi.class, e -> attrape[0] = e);
        return attrape[0];
    }

    @Test
    void leTypeEstReconnuParLesOctetsMagiques() {
        var jpeg = controle.controler(FabriqueImages.jpeg(image));
        assertThat(jpeg.type()).isEqualTo(TypeFichier.JPEG);
        assertThat(jpeg.largeur()).isEqualTo(120);
        assertThat(jpeg.hauteur()).isEqualTo(80);
        assertThat(controle.controler(FabriqueImages.png(image)).type()).isEqualTo(TypeFichier.PNG);
        assertThat(controle.controler(FabriqueImages.webp(image)).type()).isEqualTo(TypeFichier.WEBP);
        assertThat(controle.controler(FabriqueImages.svgPropre()).type()).isEqualTo(TypeFichier.SVG);
    }

    @Test
    void unFauxJpegEtUnTexteSontRefuses() {
        var e = refus(FabriqueImages.fauxJpeg());
        assertThat(e.statut().value()).isEqualTo(415);
        assertThat(e.getMessage()).isEqualTo("Ce fichier n'est pas une image acceptée (JPEG, PNG, WebP).");
        assertThat(refus(new byte[0]).statut().value()).isEqualTo(415);
        assertThat(refus("GIF89a....".getBytes()).statut().value()).isEqualTo(415);
    }

    @Test
    void unHeicEstRefuseAvecUnMessageDedie() {
        var e = refus(FabriqueImages.enTeteHeic());
        assertThat(e.statut().value()).isEqualTo(415);
        assertThat(e.getMessage()).isEqualTo("Les photos HEIC doivent être converties en JPEG avant l'envoi.");
    }

    @Test
    void unFichierDeQuinzeMoEtUnOctetEstRefuse() {
        var gros = new byte[15 * 1024 * 1024 + 1];
        var e = refus(gros);
        assertThat(e.statut().value()).isEqualTo(413);
        assertThat(e.getMessage()).isEqualTo("Le fichier dépasse 15 Mo");
    }

    @Test
    void uneImageDeclarantTropDePixelsEstRefuseeAvantDecodage() {
        var e = refus(FabriqueImages.pngDeclarant(10_000, 5_000)); // 50 millions de pixels
        assertThat(e.statut().value()).isEqualTo(422);
        assertThat(e.getMessage()).isEqualTo("L'image est trop grande (40 millions de pixels au maximum).");
    }

    @Test
    void uneImageTronqueeEstIllisible() {
        var jpeg = FabriqueImages.jpeg(image);
        var coupe = java.util.Arrays.copyOf(jpeg, 20);
        var e = refus(coupe);
        assertThat(e.statut().value()).isEqualTo(422);
        assertThat(e.getMessage()).isEqualTo("Ce fichier n'est pas une image lisible.");
    }

    @Test
    void unNomOuUnTypeAnnonceNeChangeRienCarSeulLeContenuCompte() {
        // Le contrôle ne reçoit que des octets : un JPEG reste un JPEG quel que soit son nom.
        assertThat(controle.controler(FabriqueImages.jpeg(image)).type()).isEqualTo(TypeFichier.JPEG);
    }
}
