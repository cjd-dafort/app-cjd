package mr.cjd.site.medias;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SC-001 : une photo de téléphone de plusieurs Mo est servie sur mobile en moins de 150 Ko. */
class PoidsMobileTests extends MediasIntegrationTest {

    @Test
    void unePhotoDeCinqMoEstServieSousCentCinquanteKoSurMobile() {
        // ~12 Mpx avec un grain de capteur marqué, comme un téléphone : le fichier d'origine pèse plusieurs Mo.
        var photo = FabriqueImages.jpeg(FabriqueImages.photoRealiste(4000, 3000, 24), 0.95f);
        assertThat(photo.length).as("la photo d'essai est un vrai cas lourd").isGreaterThan(4 * 1024 * 1024);
        var navigateur = sessionOuverte("EDITEUR").navigateur();

        long debut = System.nanoTime();
        var reponse = envoyer(navigateur, photo, "IMG_0001.jpg", "image/jpeg", "ACTION");
        long secondes = (System.nanoTime() - debut) / 1_000_000_000L;

        assertStatut(reponse, HttpStatus.CREATED);
        // Objectif de 4 s sur le VPS ; l'intégration continue est plus lente, d'où une assertion large.
        assertThat(secondes).as("temps de traitement en secondes").isLessThan(10);
        // Sur mobile (390 px, écran ×2 → 780 px utiles) le navigateur choisit la version de 960 px.
        var cles = fichiersStockes();
        var webp960 =
                cles.stream().filter(c -> c.endsWith("-960.webp")).findFirst().orElseThrow();
        var jpeg960 =
                cles.stream().filter(c -> c.endsWith("-960.jpg")).findFirst().orElseThrow();
        assertThat(contenu(webp960).length).as("WebP 960 px").isLessThan(150 * 1024);
        assertThat(contenu(jpeg960).length).as("JPEG 960 px (repli)").isLessThan(150 * 1024);
    }
}
