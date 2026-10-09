package mr.cjd.site.medias.infra;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import javax.xml.parsers.DocumentBuilderFactory;
import mr.cjd.site.commun.ErreurApi;
import mr.cjd.site.medias.FabriqueImages;
import org.junit.jupiter.api.Test;
import org.w3c.dom.Document;

/** SC-005 : aucun SVG servi ne contient de code actif ; un logo légitime ressort intact (R-07). */
class AssainisseurSvgTests {

    private final AssainisseurSvg assainisseur = new AssainisseurSvg();

    private static String texte(byte[] octets) {
        return new String(octets, StandardCharsets.UTF_8);
    }

    private static Document lire(byte[] octets) throws Exception {
        var f = DocumentBuilderFactory.newInstance();
        f.setNamespaceAware(true);
        return f.newDocumentBuilder().parse(new ByteArrayInputStream(octets));
    }

    @Test
    void aucunSvgServiNeContientDeCodeActif() {
        for (var piege : FabriqueImages.svgPieges().entrySet()) {
            var propre = assainisseur.assainir(piege.getValue().contenu());

            var sortie = texte(propre.octets());
            assertThat(sortie)
                    .as("piège « %s » : « %s » ne doit plus apparaître"
                            .formatted(piege.getKey(), piege.getValue().interdit()))
                    .doesNotContainIgnoringCase(piege.getValue().interdit())
                    .doesNotContainIgnoringCase("<script")
                    .doesNotContainIgnoringCase("foreignObject")
                    .doesNotContainIgnoringCase(" on")
                    .doesNotContain("javascript:")
                    .doesNotContain("data:");
            // Le résultat est toujours un SVG bien formé et sa racine reste `svg`.
            assertThat(lireSansExceptionRacine(propre.octets())).isEqualTo("svg");
        }
    }

    /** Attributs du premier élément de ce nom, par nom qualifié. */
    private static java.util.Map<String, String> attributs(Document doc, String element) {
        var noeuds = doc.getElementsByTagNameNS(AssainisseurSvg.NS_SVG, element)
                .item(0)
                .getAttributes();
        var resultat = new java.util.HashMap<String, String>();
        for (int i = 0; i < noeuds.getLength(); i++) {
            resultat.put(noeuds.item(i).getNodeName(), noeuds.item(i).getNodeValue());
        }
        return resultat;
    }

    private String lireSansExceptionRacine(byte[] octets) {
        try {
            return lire(octets).getDocumentElement().getLocalName();
        } catch (Exception e) {
            throw new AssertionError("SVG assaini mal formé : " + texte(octets), e);
        }
    }

    @Test
    void lesElementsInoffensifsDesPiegesSontConserves() {
        // Le piège « script » contient aussi un <rect> légitime : il doit survivre, seul le script disparaît.
        var propre =
                assainisseur.assainir(FabriqueImages.svgPieges().get("script").contenu());

        assertThat(texte(propre.octets())).contains("<rect").doesNotContain("script");
    }

    @Test
    void lesEntitesExternesEtLesAttaquesXmlSontRefusees() {
        for (var attaque : FabriqueImages.svgAttaquesXml().entrySet()) {
            assertThatThrownBy(() -> assainisseur.assainir(attaque.getValue()))
                    .as(attaque.getKey())
                    .isInstanceOfSatisfying(ErreurApi.class, e -> {
                        assertThat(e.statut().value()).isEqualTo(422);
                        assertThat(e.getMessage()).isEqualTo("Ce SVG contient des éléments non autorisés.");
                    });
        }
    }

    @Test
    void unDocumentQuiNEstPasUnSvgOuMalFormeEstRefuse() {
        assertThatThrownBy(() -> assainisseur.assainir("<svg><g></svg>".getBytes(StandardCharsets.UTF_8)))
                .isInstanceOf(ErreurApi.class);
        assertThatThrownBy(() -> assainisseur.assainir("<svg><rect/></svg>".getBytes(StandardCharsets.UTF_8)))
                .as("sans espace de noms SVG")
                .isInstanceOf(ErreurApi.class);
    }

    @Test
    void unSvgDePlusDeCinqCentsKoEstRefuse() {
        var gros = ("<svg xmlns=\"http://www.w3.org/2000/svg\"><title>" + "a".repeat(AssainisseurSvg.POIDS_MAX)
                        + "</title></svg>")
                .getBytes(StandardCharsets.UTF_8);

        assertThatThrownBy(() -> assainisseur.assainir(gros)).isInstanceOfSatisfying(ErreurApi.class, e -> {
            assertThat(e.statut().value()).isEqualTo(422);
            assertThat(e.getMessage()).isEqualTo("Ce SVG est trop lourd (500 Ko au maximum).");
        });
    }

    @Test
    void unLogoLegitimeRessortIntactAvecSesDimensions() throws Exception {
        var propre = assainisseur.assainir(FabriqueImages.svgPropre());

        var doc = lire(propre.octets());
        var racine = doc.getDocumentElement();
        assertThat(racine.getAttribute("viewBox")).isEqualTo("0 0 100 100");
        assertThat(propre.largeur()).isEqualTo(100);
        assertThat(propre.hauteur()).isEqualTo(100);
        // Les attributs sont comparés dans le DOM : leur ordre dans le texte n'a pas d'importance.
        assertThat(texte(propre.octets())).contains("<title>Logo</title>");
        assertThat(attributs(doc, "linearGradient")).containsEntry("id", "d");
        assertThat(attributs(doc, "circle"))
                .containsEntry("cx", "50")
                .containsEntry("cy", "50")
                .containsEntry("r", "40")
                .containsEntry("fill", "url(#d)");
        assertThat(attributs(doc, "rect"))
                .containsEntry("x", "30")
                .containsEntry("width", "40")
                .containsEntry("fill", "#fff");
        assertThat(attributs(doc, "path"))
                .containsEntry("d", "M10 10 L90 90")
                .containsEntry("stroke", "#000")
                .containsEntry("stroke-width", "2");
        assertThat(attributs(doc, "use")).containsEntry("href", "#d").containsEntry("xlink:href", "#d");
        assertThat(doc.getElementsByTagNameNS(AssainisseurSvg.NS_SVG, "stop")
                        .item(0)
                        .getAttributes()
                        .getNamedItem("stop-color")
                        .getNodeValue())
                .isEqualTo("#0A2A5E");
        // Même nombre de formes que dans l'original : rien de légitime n'a été retiré.
        for (var forme : new String[] {"circle", "rect", "path", "use", "stop", "linearGradient"}) {
            assertThat(doc.getElementsByTagNameNS(AssainisseurSvg.NS_SVG, forme).getLength())
                    .as(forme)
                    .isEqualTo(lire(FabriqueImages.svgPropre())
                            .getElementsByTagNameNS(AssainisseurSvg.NS_SVG, forme)
                            .getLength());
        }
    }

    @Test
    void lesDimensionsViennentDeWidthEtHeightSansViewBox() {
        var svg = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"240px\" height=\"80\"><g/></svg>";

        var propre = assainisseur.assainir(svg.getBytes(StandardCharsets.UTF_8));

        assertThat(propre.largeur()).isEqualTo(240);
        assertThat(propre.hauteur()).isEqualTo(80);
        var sansDimensions = assainisseur.assainir(
                "<svg xmlns=\"http://www.w3.org/2000/svg\"><g/></svg>".getBytes(StandardCharsets.UTF_8));
        assertThat(sansDimensions.largeur()).isZero();
    }

    @Test
    void uneFeuilleDeStyleSimpleEstGardeeEtUneFeuilleDangereuseNon() {
        var simple =
                "<svg xmlns=\"http://www.w3.org/2000/svg\"><style>.a{fill:#fff;stroke:#000}</style><rect class=\"a\" width=\"1\" height=\"1\"/></svg>";
        var dangereuse =
                "<svg xmlns=\"http://www.w3.org/2000/svg\"><style>.a{background:url(http://exemple.test/x)}</style><rect class=\"a\" width=\"1\" height=\"1\"/></svg>";

        assertThat(texte(assainisseur
                        .assainir(simple.getBytes(StandardCharsets.UTF_8))
                        .octets()))
                .contains("<style>.a{fill:#fff;stroke:#000}</style>");
        assertThat(texte(assainisseur
                        .assainir(dangereuse.getBytes(StandardCharsets.UTF_8))
                        .octets()))
                .doesNotContain("style>")
                .doesNotContain("exemple.test");
    }

    @Test
    void lesObfuscationsDeProtocoleEtDesStylesSontNeutralisees() {
        var svg = "<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\">"
                + "<rect width=\"1\" height=\"1\" fill=\"java&#10;script:alert(1)\"/>"
                + "<rect width=\"2\" height=\"2\" style=\"fill:red;background:url(x);stroke:JaVaScRiPt:1\"/>"
                + "</svg>";

        var sortie = texte(
                assainisseur.assainir(svg.getBytes(StandardCharsets.UTF_8)).octets());

        assertThat(sortie)
                .doesNotContainIgnoringCase("script")
                .doesNotContain("url(x)")
                .contains("style=\"fill:red;\"");
    }

    @Test
    void lesFonctionsCssQuiChargentUneRessourceSansUrlSontNeutralisees() {
        for (var css : new String[] {
            "fill:image-set('https://exemple.test/a.png' 1x)",
            "fill:image('https://exemple.test/a.png')",
            "fill:src('https://exemple.test/a.png')",
            "fill:cross-fade(red, blue)",
            "fill:element(#x)",
            "-moz-binding:foo"
        }) {
            var svg = "<svg xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"1\" height=\"1\" style=\"" + css
                    + ";stroke:#000\"/></svg>";

            var sortie = texte(
                    assainisseur.assainir(svg.getBytes(StandardCharsets.UTF_8)).octets());

            assertThat(sortie)
                    .as(css)
                    .doesNotContain("exemple.test")
                    .doesNotContain("cross-fade")
                    .doesNotContain("binding");
            assertThat(sortie).as(css).contains("style=\"stroke:#000;\"");
        }
        var feuille = "<svg xmlns=\"http://www.w3.org/2000/svg\"><style>.a{fill:image-set(\"x\" 1x)}</style></svg>";
        assertThat(texte(assainisseur
                        .assainir(feuille.getBytes(StandardCharsets.UTF_8))
                        .octets()))
                .doesNotContain("style>");
    }

    @Test
    void uneImbricationOuUnNombreDElementsDemesuresEstRefuse() {
        var profond =
                "<svg xmlns=\"http://www.w3.org/2000/svg\">" + "<g>".repeat(60_000) + "</g>".repeat(60_000) + "</svg>";
        var large = "<svg xmlns=\"http://www.w3.org/2000/svg\">" + "<g/>".repeat(6_000) + "</svg>";
        for (var abusif : new String[] {profond, large}) {
            var octets = abusif.getBytes(StandardCharsets.UTF_8);
            assertThat(octets.length).isLessThan(AssainisseurSvg.POIDS_MAX + 1);

            assertThatThrownBy(() -> assainisseur.assainir(octets)).isInstanceOfSatisfying(ErreurApi.class, e -> {
                assertThat(e.statut().value()).isEqualTo(422); // jamais une erreur 500
                assertThat(e.getMessage()).isEqualTo("Ce SVG contient des éléments non autorisés.");
            });
        }
        // 20 niveaux d'imbrication restent permis.
        var normal = "<svg xmlns=\"http://www.w3.org/2000/svg\">" + "<g>".repeat(20) + "<rect/>" + "</g>".repeat(20)
                + "</svg>";
        assertThat(assainisseur
                        .assainir(normal.getBytes(StandardCharsets.UTF_8))
                        .octets())
                .isNotEmpty();
    }
}
