package mr.cjd.site.medias.infra;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayInputStream;
import java.util.ArrayList;
import javax.imageio.ImageIO;
import mr.cjd.site.medias.FabriqueImages;
import mr.cjd.site.medias.domaine.Emplacement;
import mr.cjd.site.medias.domaine.TypeFichier;
import org.junit.jupiter.api.Test;
import org.springframework.util.unit.DataSize;

/** Revue sécurité B1 : aucun WebP reçu n'est décodé par la libwebp native de 2020 (CVE-2023-4863). */
class LecteursSursTests {

    private static java.util.List<String> lecteursWebp() {
        var noms = new ArrayList<String>();
        ImageIO.getImageReadersByFormatName("webp")
                .forEachRemaining(
                        r -> noms.add(r.getOriginatingProvider().getClass().getName()));
        ImageIO.getImageReadersByMIMEType("image/webp")
                .forEachRemaining(
                        r -> noms.add(r.getOriginatingProvider().getClass().getName()));
        return noms;
    }

    @Test
    void leLecteurNatifEstRetireEtLeLecteurEnJavaPurRestePourLeWebp() {
        // Charger les classes qui lisent des images retire le lecteur natif.
        new ControleFichier(DataSize.ofMegabytes(15), 40_000_000L);
        new TraitementImage(75, 78, 95);

        var lecteurs = lecteursWebp();

        assertThat(lecteurs).isNotEmpty();
        assertThat(lecteurs).noneMatch(nom -> nom.startsWith("com.luciad."));
        assertThat(lecteurs).allMatch(nom -> nom.startsWith("com.twelvemonkeys."));
    }

    @Test
    void lEcrivainWebpNatifResteDisponiblePourProduireLesVersions() {
        new TraitementImage(75, 78, 95);

        assertThat(ImageIO.getImageWritersByFormatName("webp").hasNext()).isTrue();
    }

    @Test
    void unWebpRecuEstDecodeParLeLecteurEnJavaPur() throws Exception {
        var controle = new ControleFichier(DataSize.ofMegabytes(15), 40_000_000L);
        var traitement = new TraitementImage(75, 78, 95);
        var image = FabriqueImages.photoRealiste(800, 600);
        var sources = java.util.List.of(
                FabriqueImages.webp(image), // WebP simple
                FabriqueImages.webpAvecExif(image, true)); // WebP étendu (VP8X) avec métadonnées

        for (var source : sources) {
            var verifie = controle.controler(source);
            assertThat(verifie.type()).isEqualTo(TypeFichier.WEBP);
            assertThat(verifie.largeur()).isEqualTo(800);
            var traitee = traitement.traiter(source, TypeFichier.WEBP, Emplacement.ACTION);
            assertThat(traitee.largeur()).isEqualTo(800);
            assertThat(ImageIO.read(new ByteArrayInputStream(traitee.original())))
                    .isNotNull();
        }
    }
}
