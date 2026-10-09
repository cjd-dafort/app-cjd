package mr.cjd.site.medias;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import mr.cjd.site.auth.ClientHttp;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US4 : logos vectoriels acceptés sur les logos seulement, toujours assainis (FR-008, SC-005). */
class SvgMediasTests extends MediasIntegrationTest {

    private ClientHttp editeur() {
        return sessionOuverte("EDITEUR").navigateur();
    }

    private static String svgStocke() {
        return new String(
                contenu(fichiersStockes().stream()
                        .filter(c -> c.endsWith(".svg"))
                        .findFirst()
                        .orElseThrow()),
                StandardCharsets.UTF_8);
    }

    @Test
    void unSvgEstAccepteSurUnLogo() {
        for (var emplacement : new String[] {"LOGO_PARTENAIRE", "LOGO_CLUB"}) {
            var navigateur =
                    emplacement.equals("LOGO_CLUB") ? sessionOuverte("ADMIN").navigateur() : editeur();

            var reponse = envoyer(navigateur, FabriqueImages.svgPropre(), "logo.svg", "image/svg+xml", emplacement);

            assertStatut(reponse, HttpStatus.CREATED);
            assertThat(reponse.corps())
                    .contains("\"typeMime\":\"image/svg+xml\"")
                    .contains("\"format\":\"svg\"")
                    .contains("\"largeur\":100")
                    .contains("\"apercuComplet\":null")
                    .containsPattern("\"apercu\":\"/media/\\d{4}/\\d{2}/[0-9a-f-]{36}-r1\\.svg\"");
        }
        // Un seul fichier par SVG : le SVG assaini ; ni original privé, ni versions raster, ni aperçu complet.
        var cles = fichiersStockes();
        assertThat(cles).hasSize(2).allMatch(c -> c.endsWith("-r1.svg")).noneMatch(c -> c.startsWith("prive/"));
        assertThat(jdbc.queryForObject("select count(*) from media where cle_original is null", Integer.class))
                .isEqualTo(2);
    }

    @Test
    void unSvgSurUnePhotoDeContenuEstRefuse() {
        var navigateur = editeur();
        for (var emplacement : new String[] {"ACCROCHE", "ACTION", "ACTUALITE", "PORTRAIT"}) {
            var reponse = envoyer(navigateur, FabriqueImages.svgPropre(), "logo.svg", "image/svg+xml", emplacement);

            assertStatut(reponse, HttpStatus.UNPROCESSABLE_CONTENT);
            assertThat(reponse.corps()).as(emplacement).contains("Le format SVG est réservé aux logos.");
        }
        assertThat(fichiersStockes()).isEmpty();
    }

    @Test
    void aucunSvgServiNeContientDeCodeActif() {
        var navigateur = editeur();
        for (var piege : FabriqueImages.svgPieges().entrySet()) {
            var reponse = envoyer(
                    navigateur,
                    piege.getValue().contenu(),
                    piege.getKey() + ".svg",
                    "image/svg+xml",
                    "LOGO_PARTENAIRE");

            assertStatut(reponse, HttpStatus.CREATED);
            assertThat(svgStocke())
                    .as(piege.getKey())
                    .doesNotContainIgnoringCase(piege.getValue().interdit());
            jdbc.update("delete from media");
            fichiersStockes().forEach(c -> chemin(c).toFile().delete());
        }
    }

    @Test
    void lesAttaquesXmlEtLesFichiersQuiNeSontPasDesSvgSontRefuses() {
        var navigateur = editeur();
        for (var attaque : FabriqueImages.svgAttaquesXml().entrySet()) {
            var reponse = envoyer(navigateur, attaque.getValue(), "x.svg", "image/svg+xml", "LOGO_PARTENAIRE");

            assertThat(reponse.statut()).as(attaque.getKey()).isIn(415, 422);
        }
        var gros = ("<svg xmlns=\"http://www.w3.org/2000/svg\"><title>" + "a".repeat(600 * 1024) + "</title></svg>")
                .getBytes(StandardCharsets.UTF_8);
        var trop = envoyer(navigateur, gros, "gros.svg", "image/svg+xml", "LOGO_PARTENAIRE");
        assertStatut(trop, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(trop.corps()).contains("500 Ko");
        assertThat(fichiersStockes()).isEmpty();
        assertThat(jdbc.queryForObject("select count(*) from media", Integer.class))
                .isZero();
    }

    @Test
    void unSvgNePeutPasEtreRecadreMaisPeutEtreDecrit() {
        var navigateur = editeur();
        var cree = envoyer(navigateur, FabriqueImages.svgPropre(), "logo.svg", "image/svg+xml", "LOGO_PARTENAIRE");
        var id = idDe(cree);

        var recadrage = navigateur.patch(
                "/api/admin/medias/" + id,
                "{\"version\":" + versionDe(cree) + ",\"recadrage\":{\"x\":0,\"y\":0,\"l\":50,\"h\":50}}");
        assertStatut(recadrage, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(recadrage.corps()).contains("ne se recadre pas");

        var description = navigateur.patch(
                "/api/admin/medias/" + id,
                "{\"version\":" + versionDe(cree) + ",\"altFr\":\"Logo du partenaire\",\"altAr\":\"شعار الشريك\"}");
        assertStatut(description, HttpStatus.OK);
        assertThat(description.corps()).contains("\"altFr\":\"Logo du partenaire\"");
    }

    @Test
    void imagePubliqueDUnSvgNaQuUnSrc() {
        var navigateur = editeur();
        var id = idDe(envoyer(navigateur, FabriqueImages.svgPropre(), "logo.svg", "image/svg+xml", "LOGO_PARTENAIRE"));

        var image = apiImage(id);

        assertThat(image.src()).matches("/media/\\d{4}/\\d{2}/" + id + "-r1\\.svg");
        assertThat(image.srcsetWebp()).isEmpty();
        assertThat(image.srcsetJpeg()).isEmpty();
        assertThat(image.largeur()).isEqualTo(100);
    }

    @org.springframework.beans.factory.annotation.Autowired
    private mr.cjd.site.medias.api.MediasApi api;

    private mr.cjd.site.medias.api.ImagePublique apiImage(java.util.UUID id) {
        return api.image(id, mr.cjd.site.commun.Langue.FR);
    }
}
