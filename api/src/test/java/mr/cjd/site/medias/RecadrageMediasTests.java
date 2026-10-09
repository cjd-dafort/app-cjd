package mr.cjd.site.medias;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.Color;
import java.io.ByteArrayInputStream;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import javax.imageio.ImageIO;
import mr.cjd.site.auth.ClientHttp;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US3 : recadrage au ratio de l'emplacement, rejouable depuis l'original, sans jamais l'altérer. */
class RecadrageMediasTests extends MediasIntegrationTest {

    private static String zone(int x, int y, int l, int h) {
        return "\"recadrage\":{\"x\":%d,\"y\":%d,\"l\":%d,\"h\":%d}".formatted(x, y, l, h);
    }

    private static String corps(int version, String champs) {
        return "{\"version\":" + version + "," + champs + "}";
    }

    private ClientHttp.Reponse photo(ClientHttp navigateur, String emplacement, int largeur, int hauteur) {
        return envoyerPhoto(
                navigateur, FabriqueImages.jpeg(FabriqueImages.photoRealiste(largeur, hauteur)), emplacement);
    }

    private static String empreinte(String cle) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(contenu(cle)));
    }

    private static List<String> clesPubliques() {
        return fichiersStockes().stream().filter(c -> !c.startsWith("prive/")).toList();
    }

    private static String cleOriginale() {
        return fichiersStockes().stream()
                .filter(c -> c.startsWith("prive/") && !c.endsWith("-apercu.jpg"))
                .findFirst()
                .orElseThrow();
    }

    @Test
    void lesRatiosImposesParEmplacementSontRespectes() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var action = photo(navigateur, "ACTION", 1600, 1200);
        var portrait = photo(navigateur, "PORTRAIT", 1600, 1200);

        // 3:2 accepté pour une action ; refusé pour un portrait (1:1), et inversement.
        assertStatut(
                navigateur.patch(
                        "/api/admin/medias/" + idDe(action), corps(versionDe(action), zone(100, 100, 900, 600))),
                HttpStatus.OK);
        assertStatut(
                navigateur.patch(
                        "/api/admin/medias/" + idDe(portrait), corps(versionDe(portrait), zone(0, 0, 900, 900))),
                HttpStatus.OK);
        var mauvais = navigateur.patch(
                "/api/admin/medias/" + idDe(portrait), corps(versionDe(portrait) + 1, zone(0, 0, 900, 600)));
        assertStatut(mauvais, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(mauvais.corps()).contains("\"champ\":\"recadrage\"").contains("1:1");
        var carre = navigateur.patch(
                "/api/admin/medias/" + idDe(action), corps(versionDe(action) + 1, zone(0, 0, 600, 600)));
        assertStatut(carre, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(carre.corps()).contains("3:2");
    }

    @Test
    void unRecadrageProduitUneNouvelleRevisionEtLaisseLOriginalIntact() throws Exception {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var cree = photo(navigateur, "ACTION", 2000, 1500);
        var id = idDe(cree);
        var original = cleOriginale();
        var empreinteAvant = empreinte(original);
        var avant = clesPubliques();
        assertThat(avant).allMatch(c -> c.contains("-r1-"));

        var reponse = navigateur.patch("/api/admin/medias/" + id, corps(versionDe(cree), zone(200, 100, 1200, 800)));

        assertStatut(reponse, HttpStatus.OK);
        assertThat(reponse.corps())
                .contains("\"revision\":2")
                .contains("\"recadrage\":{\"x\":200,\"y\":100,\"l\":1200,\"h\":800}");
        assertThat(empreinte(original)).as("l'original n'est jamais altéré").isEqualTo(empreinteAvant);
        var apres = clesPubliques();
        assertThat(apres).isNotEmpty().allMatch(c -> c.contains("-r2-")); // anciennes versions supprimées
        assertThat(apres).doesNotContainAnyElementsOf(avant); // FR-007 : un nouveau nom pour un nouveau contenu
        // Chaque version décrite en base existe sur le disque.
        for (var cle : apres) {
            assertThat(chemin(cle)).exists();
        }
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void lesVersionsSontRegenereesDepuisLOriginalEtLaZoneChoisie() throws Exception {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        // 1200 × 800 : un repère rouge en haut à gauche (300 × 200) et bleu en haut à droite.
        var cree = envoyerPhoto(navigateur, FabriqueImages.jpeg(FabriqueImages.avecRepere(1200, 800)), "ACTION");

        var reponse = navigateur.patch("/api/admin/medias/" + idDe(cree), corps(versionDe(cree), zone(0, 0, 300, 200)));

        assertStatut(reponse, HttpStatus.OK);
        var jpeg = clesPubliques().stream()
                .filter(c -> c.endsWith(".jpg"))
                .findFirst()
                .orElseThrow();
        var image = ImageIO.read(new ByteArrayInputStream(contenu(jpeg)));
        assertThat(image.getWidth()).isEqualTo(300); // zone plus étroite que 480 px : une seule version
        var centre = new Color(image.getRGB(image.getWidth() / 2, image.getHeight() / 2));
        assertThat(centre.getRed()).isGreaterThan(180);
        assertThat(centre.getGreen()).isLessThan(90); // la zone choisie est bien le coin rouge de l'original
    }

    @Test
    void unRecadrageHorsImageOuTropPetitEstRefuseSansRienChanger() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var cree = photo(navigateur, "ACTION", 1200, 800);
        var id = idDe(cree);
        var avant = fichiersStockes();

        for (var zone :
                List.of(zone(900, 0, 600, 400), zone(0, 600, 600, 400), zone(-1, 0, 600, 400), zone(0, 0, 30, 20))) {
            var reponse = navigateur.patch("/api/admin/medias/" + id, corps(versionDe(cree), zone));
            assertStatut(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
            assertThat(reponse.corps()).contains("\"champ\":\"recadrage\"");
        }
        var illisible =
                navigateur.patch("/api/admin/medias/" + id, corps(versionDe(cree), "\"recadrage\":{\"x\":\"a\"}"));
        assertStatut(illisible, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(fichiersStockes()).isEqualTo(avant);
    }

    @Test
    void rendreLeRecadrageNulRetabliLeCentrage() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var cree = photo(navigateur, "ACTION", 1200, 800);
        var id = idDe(cree);
        var recadre = navigateur.patch("/api/admin/medias/" + id, corps(versionDe(cree), zone(0, 0, 900, 600)));
        assertStatut(recadre, HttpStatus.OK);

        var reinitialise = navigateur.patch("/api/admin/medias/" + id, corps(versionDe(recadre), "\"recadrage\":null"));

        assertStatut(reinitialise, HttpStatus.OK);
        assertThat(reinitialise.corps()).contains("\"recadrage\":null").contains("\"revision\":3");
        assertThat(clesPubliques()).isNotEmpty().allMatch(c -> c.contains("-r3-"));
    }

    @Test
    void redemanderLeMemeRecadrageNeChangeRien() {
        var navigateur = sessionOuverte("EDITEUR").navigateur();
        var cree = photo(navigateur, "ACTION", 1200, 800);
        var id = idDe(cree);
        var premier = navigateur.patch("/api/admin/medias/" + id, corps(versionDe(cree), zone(0, 0, 900, 600)));
        var avant = fichiersStockes();

        var second = navigateur.patch("/api/admin/medias/" + id, corps(versionDe(premier), zone(0, 0, 900, 600)));

        assertStatut(second, HttpStatus.OK);
        assertThat(second.corps()).contains("\"revision\":2");
        assertThat(fichiersStockes()).isEqualTo(avant);
        assertThat(actionsDuJournal().stream().filter("media.recadre"::equals).count())
                .isEqualTo(1);
    }

    @Test
    void unConflitDeVersionNeLaisseAucunFichierEnPlus() {
        var marie = sessionOuverte("EDITEUR").navigateur();
        var omar = sessionOuverte("EDITEUR").navigateur();
        var cree = photo(marie, "ACTION", 1200, 800);
        var id = idDe(cree);
        int version = versionDe(cree);
        assertStatut(marie.patch("/api/admin/medias/" + id, corps(version, zone(0, 0, 900, 600))), HttpStatus.OK);
        var avant = fichiersStockes();

        var perdant = omar.patch("/api/admin/medias/" + id, corps(version, zone(100, 100, 600, 400)));

        assertStatut(perdant, HttpStatus.CONFLICT);
        assertThat(fichiersStockes()).isEqualTo(avant);
    }

    @Test
    void leRecadrageEstInscritAuJournalSansLeTexteDesDescriptions() {
        var editeur = sessionOuverte("EDITEUR");
        var cree = photo(editeur.navigateur(), "ACTION", 1200, 800);

        assertStatut(
                editeur.navigateur()
                        .patch("/api/admin/medias/" + idDe(cree), corps(versionDe(cree), zone(0, 0, 900, 600))),
                HttpStatus.OK);

        assertThat(actionsDuJournal()).contains("media.envoye", "media.recadre").doesNotContain("media.decrit");
        assertThat(jdbc.queryForObject("select utilisateur_id from journal where action = 'media.recadre'", UUID.class))
                .isEqualTo(editeur.id());
    }
}
