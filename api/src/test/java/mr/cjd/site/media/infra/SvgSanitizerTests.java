package mr.cjd.site.media.infra;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import javax.xml.parsers.DocumentBuilderFactory;
import mr.cjd.site.common.ApiError;
import mr.cjd.site.media.ImageFactory;
import org.junit.jupiter.api.Test;
import org.w3c.dom.Document;

/** SC-005 : aucun SVG servi ne contient de code actif ; un logo légitime ressort intact (R-07). */
class SvgSanitizerTests {

    private final SvgSanitizer sanitizer = new SvgSanitizer();

    private static String text(byte[] bytes) {
        return new String(bytes, StandardCharsets.UTF_8);
    }

    private static Document read(byte[] bytes) throws Exception {
        var f = DocumentBuilderFactory.newInstance();
        f.setNamespaceAware(true);
        return f.newDocumentBuilder().parse(new ByteArrayInputStream(bytes));
    }

    @Test
    void noServedSvgContainsActiveCode() {
        for (var trap : ImageFactory.svgTraps().entrySet()) {
            var own = sanitizer.sanitize(trap.getValue().content());

            var output = text(own.bytes());
            assertThat(output)
                    .as("piège « %s » : « %s » ne doit plus apparaître"
                            .formatted(trap.getKey(), trap.getValue().forbidden()))
                    .doesNotContainIgnoringCase(trap.getValue().forbidden())
                    .doesNotContainIgnoringCase("<script")
                    .doesNotContainIgnoringCase("foreignObject")
                    .doesNotContainIgnoringCase(" on")
                    .doesNotContain("javascript:")
                    .doesNotContain("data:");
            // Le résultat est toujours un SVG bien formé et sa racine reste `svg`.
            assertThat(readWithoutRootException(own.bytes())).isEqualTo("svg");
        }
    }

    /** Attributs du premier élément de ce nom, par nom qualifié. */
    private static java.util.Map<String, String> attributes(Document doc, String element) {
        var nodes =
                doc.getElementsByTagNameNS(SvgSanitizer.NS_SVG, element).item(0).getAttributes();
        var result = new java.util.HashMap<String, String>();
        for (int i = 0; i < nodes.getLength(); i++) {
            result.put(nodes.item(i).getNodeName(), nodes.item(i).getNodeValue());
        }
        return result;
    }

    private String readWithoutRootException(byte[] bytes) {
        try {
            return read(bytes).getDocumentElement().getLocalName();
        } catch (Exception e) {
            throw new AssertionError("SVG assaini mal formé : " + text(bytes), e);
        }
    }

    @Test
    void harmlessElementsOfTrapsAreKept() {
        // Le piège « script » contient aussi un <rect> légitime : il doit survivre, seul le script disparaît.
        var own = sanitizer.sanitize(ImageFactory.svgTraps().get("script").content());

        assertThat(text(own.bytes())).contains("<rect").doesNotContain("script");
    }

    @Test
    void externalEntitiesAndXmlAttacksAreRejected() {
        for (var attaque : ImageFactory.svgAttaquesXml().entrySet()) {
            assertThatThrownBy(() -> sanitizer.sanitize(attaque.getValue()))
                    .as(attaque.getKey())
                    .isInstanceOfSatisfying(ApiError.class, e -> {
                        assertThat(e.status().value()).isEqualTo(422);
                        assertThat(e.getMessage()).isEqualTo("Ce SVG contient des éléments non autorisés.");
                    });
        }
    }

    @Test
    void documentThatIsNotSvgOrMalformedIsRejected() {
        assertThatThrownBy(() -> sanitizer.sanitize("<svg><g></svg>".getBytes(StandardCharsets.UTF_8)))
                .isInstanceOf(ApiError.class);
        assertThatThrownBy(() -> sanitizer.sanitize("<svg><rect/></svg>".getBytes(StandardCharsets.UTF_8)))
                .as("sans espace de noms SVG")
                .isInstanceOf(ApiError.class);
    }

    @Test
    void svgOverFiveHundredKbIsRejected() {
        var large = ("<svg xmlns=\"http://www.w3.org/2000/svg\"><title>" + "a".repeat(SvgSanitizer.MAX_WEIGHT)
                        + "</title></svg>")
                .getBytes(StandardCharsets.UTF_8);

        assertThatThrownBy(() -> sanitizer.sanitize(large)).isInstanceOfSatisfying(ApiError.class, e -> {
            assertThat(e.status().value()).isEqualTo(422);
            assertThat(e.getMessage()).isEqualTo("Ce SVG est trop lourd (500 Ko au maximum).");
        });
    }

    @Test
    void legitimateLogoComesOutIntactWithItsDimensions() throws Exception {
        var own = sanitizer.sanitize(ImageFactory.cleanSvg());

        var doc = read(own.bytes());
        var root = doc.getDocumentElement();
        assertThat(root.getAttribute("viewBox")).isEqualTo("0 0 100 100");
        assertThat(own.width()).isEqualTo(100);
        assertThat(own.height()).isEqualTo(100);
        // Les attributs sont comparés dans le DOM : leur ordre dans le texte n'a pas d'importance.
        assertThat(text(own.bytes())).contains("<title>Logo</title>");
        assertThat(attributes(doc, "linearGradient")).containsEntry("id", "d");
        assertThat(attributes(doc, "circle"))
                .containsEntry("cx", "50")
                .containsEntry("cy", "50")
                .containsEntry("r", "40")
                .containsEntry("fill", "url(#d)");
        assertThat(attributes(doc, "rect"))
                .containsEntry("x", "30")
                .containsEntry("width", "40")
                .containsEntry("fill", "#fff");
        assertThat(attributes(doc, "path"))
                .containsEntry("d", "M10 10 L90 90")
                .containsEntry("stroke", "#000")
                .containsEntry("stroke-width", "2");
        assertThat(attributes(doc, "use")).containsEntry("href", "#d").containsEntry("xlink:href", "#d");
        assertThat(doc.getElementsByTagNameNS(SvgSanitizer.NS_SVG, "stop")
                        .item(0)
                        .getAttributes()
                        .getNamedItem("stop-color")
                        .getNodeValue())
                .isEqualTo("#0A2A5E");
        // Même nombre de formes que dans l'original : rien de légitime n'a été retiré.
        for (var shape : new String[] {"circle", "rect", "path", "use", "stop", "linearGradient"}) {
            assertThat(doc.getElementsByTagNameNS(SvgSanitizer.NS_SVG, shape).getLength())
                    .as(shape)
                    .isEqualTo(read(ImageFactory.cleanSvg())
                            .getElementsByTagNameNS(SvgSanitizer.NS_SVG, shape)
                            .getLength());
        }
    }

    @Test
    void dimensionsComeFromWidthAndHeightWithoutViewBox() {
        var svg = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"240px\" height=\"80\"><g/></svg>";

        var own = sanitizer.sanitize(svg.getBytes(StandardCharsets.UTF_8));

        assertThat(own.width()).isEqualTo(240);
        assertThat(own.height()).isEqualTo(80);
        var withoutDimensions = sanitizer.sanitize(
                "<svg xmlns=\"http://www.w3.org/2000/svg\"><g/></svg>".getBytes(StandardCharsets.UTF_8));
        assertThat(withoutDimensions.width()).isZero();
    }

    @Test
    void simpleStyleSheetIsKeptAndDangerousOneIsNot() {
        var simple =
                "<svg xmlns=\"http://www.w3.org/2000/svg\"><style>.a{fill:#fff;stroke:#000}</style><rect class=\"a\" width=\"1\" height=\"1\"/></svg>";
        var dangerous =
                "<svg xmlns=\"http://www.w3.org/2000/svg\"><style>.a{background:url(http://exemple.test/x)}</style><rect class=\"a\" width=\"1\" height=\"1\"/></svg>";

        assertThat(text(sanitizer
                        .sanitize(simple.getBytes(StandardCharsets.UTF_8))
                        .bytes()))
                .contains("<style>.a{fill:#fff;stroke:#000}</style>");
        assertThat(text(sanitizer
                        .sanitize(dangerous.getBytes(StandardCharsets.UTF_8))
                        .bytes()))
                .doesNotContain("style>")
                .doesNotContain("exemple.test");
    }

    @Test
    void protocolAndStyleObfuscationsAreNeutralized() {
        var svg = "<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\">"
                + "<rect width=\"1\" height=\"1\" fill=\"java&#10;script:alert(1)\"/>"
                + "<rect width=\"2\" height=\"2\" style=\"fill:red;background:url(x);stroke:JaVaScRiPt:1\"/>"
                + "</svg>";

        var output =
                text(sanitizer.sanitize(svg.getBytes(StandardCharsets.UTF_8)).bytes());

        assertThat(output)
                .doesNotContainIgnoringCase("script")
                .doesNotContain("url(x)")
                .contains("style=\"fill:red;\"");
    }

    @Test
    void cssFunctionsLoadingResourceWithoutUrlAreNeutralized() {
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

            var output = text(
                    sanitizer.sanitize(svg.getBytes(StandardCharsets.UTF_8)).bytes());

            assertThat(output)
                    .as(css)
                    .doesNotContain("exemple.test")
                    .doesNotContain("cross-fade")
                    .doesNotContain("binding");
            assertThat(output).as(css).contains("style=\"stroke:#000;\"");
        }
        var leaf = "<svg xmlns=\"http://www.w3.org/2000/svg\"><style>.a{fill:image-set(\"x\" 1x)}</style></svg>";
        assertThat(text(sanitizer
                        .sanitize(leaf.getBytes(StandardCharsets.UTF_8))
                        .bytes()))
                .doesNotContain("style>");
    }

    @Test
    void excessiveNestingOrElementCountIsRejected() {
        var deep =
                "<svg xmlns=\"http://www.w3.org/2000/svg\">" + "<g>".repeat(60_000) + "</g>".repeat(60_000) + "</svg>";
        var large = "<svg xmlns=\"http://www.w3.org/2000/svg\">" + "<g/>".repeat(6_000) + "</svg>";
        for (var abusive : new String[] {deep, large}) {
            var bytes = abusive.getBytes(StandardCharsets.UTF_8);
            assertThat(bytes.length).isLessThan(SvgSanitizer.MAX_WEIGHT + 1);

            assertThatThrownBy(() -> sanitizer.sanitize(bytes)).isInstanceOfSatisfying(ApiError.class, e -> {
                assertThat(e.status().value()).isEqualTo(422); // jamais une erreur 500
                assertThat(e.getMessage()).isEqualTo("Ce SVG contient des éléments non autorisés.");
            });
        }
        // 20 niveaux d'imbrication restent permis.
        var normal = "<svg xmlns=\"http://www.w3.org/2000/svg\">" + "<g>".repeat(20) + "<rect/>" + "</g>".repeat(20)
                + "</svg>";
        assertThat(sanitizer.sanitize(normal.getBytes(StandardCharsets.UTF_8)).bytes())
                .isNotEmpty();
    }
}
