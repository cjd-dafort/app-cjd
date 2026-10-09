package mr.cjd.site.medias;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import mr.cjd.site.auth.AuthIntegrationTest;
import mr.cjd.site.medias.domaine.Emplacement;
import mr.cjd.site.medias.domaine.Media;
import mr.cjd.site.medias.domaine.Recadrage;
import mr.cjd.site.medias.domaine.VarianteMedia;
import mr.cjd.site.medias.infra.MediaRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** L'entité `Media` s'enregistre et se relit telle quelle (colonnes JSON, version, UUID v7). */
class MediaRepositoryTests extends AuthIntegrationTest {

    @Autowired
    private MediaRepository medias;

    @Test
    void unMediaEstEnregistreEtRelu() {
        var auteur = creerUtilisateur(adresse(), "EDITEUR", "ACTIF");
        var maintenant = Instant.parse("2026-10-09T10:00:00Z");
        var variantes = List.of(new VarianteMedia(960, 640, "webp", "2026/10/x-r1-960.webp", 70000));
        var media = Media.creer(
                "photo.jpg",
                "image/jpeg",
                Emplacement.ACTION,
                4000,
                3000,
                6_000_000,
                "prive/2026/10/x.jpg",
                variantes,
                auteur,
                maintenant);

        var enregistre = medias.saveAndFlush(media);
        var relu = medias.findById(enregistre.getId()).orElseThrow();

        assertThat(relu.getId()).isNotNull();
        assertThat(relu.getId().version()).isEqualTo(7);
        assertThat(relu.getVariantes()).isEqualTo(variantes);
        assertThat(relu.getRecadrage()).isNull();
        assertThat(relu.getRevision()).isEqualTo(1);
        assertThat(relu.getEmplacement()).isEqualTo(Emplacement.ACTION);

        relu.recadrer(new Recadrage(10, 20, 3000, 2000), variantes, auteur, maintenant.plusSeconds(5));
        relu.decrire("  Les jeunes du club  ", " ", auteur, maintenant.plusSeconds(5));
        medias.saveAndFlush(relu);
        var modifie = medias.findById(relu.getId()).orElseThrow();
        assertThat(modifie.getRecadrage()).isEqualTo(new Recadrage(10, 20, 3000, 2000));
        assertThat(modifie.getRevision()).isEqualTo(2);
        assertThat(modifie.getAltFr()).isEqualTo("Les jeunes du club");
        assertThat(modifie.getAltAr()).isNull();
        assertThat(modifie.getVersion()).isGreaterThan(0);
    }
}
