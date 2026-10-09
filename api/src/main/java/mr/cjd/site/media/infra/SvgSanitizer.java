package mr.cjd.site.media.infra;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.parsers.ParserConfigurationException;
import mr.cjd.site.media.domain.MediaErrors;
import org.springframework.stereotype.Component;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.xml.sax.SAXException;

/**
 * Assainit un logo SVG par <b>liste blanche</b> (research.md R-07) : l'analyseur XML refuse toute déclaration de type de
 * document (donc toute entité externe ou « milliard de rires »), puis on <b>reconstruit</b> un document qui ne contient
 * que des éléments et des attributs connus et sans danger. Tout le reste — script, gestionnaire d'événement, objet
 * étranger, image, lien externe, URI {@code data:} ou {@code javascript:} — disparaît. Le fichier d'origine n'est jamais
 * servi.
 */
@Component
public class SvgSanitizer {

    /** Un SVG propre et ses dimensions (0 quand le fichier n'en déclare pas). */
    public record Svg(byte[] bytes, int width, int height) {}

    static final String NS_SVG = "http://www.w3.org/2000/svg";
    static final String NS_XLINK = "http://www.w3.org/1999/xlink";
    /** Poids maximal d'un SVG accepté (R-07). */
    static final int MAX_WEIGHT = 500 * 1024;

    private static final Set<String> ELEMENTS = Set.of(
            "svg",
            "g",
            "path",
            "rect",
            "circle",
            "ellipse",
            "line",
            "polyline",
            "polygon",
            "defs",
            "linearGradient",
            "radialGradient",
            "stop",
            "clipPath",
            "mask",
            "title",
            "desc",
            "use",
            "style",
            "text",
            "tspan");
    private static final Set<String> TEXT = Set.of("title", "desc", "style", "text", "tspan");

    private static final Set<String> ATTRIBUTES = Set.of(
            "id",
            "class",
            "d",
            "x",
            "y",
            "x1",
            "x2",
            "y1",
            "y2",
            "cx",
            "cy",
            "r",
            "rx",
            "ry",
            "fx",
            "fy",
            "width",
            "height",
            "points",
            "transform",
            "viewBox",
            "preserveAspectRatio",
            "fill",
            "fill-opacity",
            "fill-rule",
            "stroke",
            "stroke-width",
            "stroke-linecap",
            "stroke-linejoin",
            "stroke-miterlimit",
            "stroke-dasharray",
            "stroke-dashoffset",
            "stroke-opacity",
            "opacity",
            "offset",
            "stop-color",
            "stop-opacity",
            "gradientUnits",
            "gradientTransform",
            "spreadMethod",
            "clip-path",
            "clip-rule",
            "clipPathUnits",
            "mask",
            "maskUnits",
            "maskContentUnits",
            "font-family",
            "font-size",
            "font-weight",
            "text-anchor",
            "dx",
            "dy",
            "display",
            "visibility",
            "version");
    /** Propriétés CSS permises dans un attribut {@code style}. */
    private static final Set<String> PROPERTIES = Set.of(
            "fill",
            "fill-opacity",
            "fill-rule",
            "stroke",
            "stroke-width",
            "stroke-linecap",
            "stroke-linejoin",
            "stroke-miterlimit",
            "stroke-dasharray",
            "stroke-dashoffset",
            "stroke-opacity",
            "opacity",
            "stop-color",
            "stop-opacity",
            "clip-path",
            "clip-rule",
            "mask",
            "font-family",
            "font-size",
            "font-weight",
            "text-anchor",
            "display",
            "visibility");

    private static final Pattern REFERENCE_LOCALE = Pattern.compile("url\\(\\s*#[\\w.:-]+\\s*\\)");
    private static final Pattern URL = Pattern.compile("url\\(");
    /** Fonctions CSS qui peuvent charger une ressource sans passer par {@code url(} (revue sécurité M1). */
    private static final Pattern EXTERNAL_CSS_FUNCTIONS =
            Pattern.compile("(image-set|image|src|cross-fade|element|paint)\\(|-moz-binding|behavior:");
    /** Profondeur et nombre d'éléments maximaux : un SVG de logo n'en a pas besoin de plus (revue sécurité M2). */
    private static final int MAX_DEPTH = 32;

    private static final int ELEMENTS_MAX = 5000;
    private static final Pattern CSS_SIMPLE = Pattern.compile("[\\w\\s.#:;,{}%()'\"!>+*\\[\\]=/-]*");
    private static final Pattern COUNT = Pattern.compile("^\\s*(\\d+(?:\\.\\d+)?)");

    private final DocumentBuilderFactory factory = createFactory();

    private static DocumentBuilderFactory createFactory() {
        try {
            var f = DocumentBuilderFactory.newInstance();
            f.setNamespaceAware(true);
            f.setXIncludeAware(false);
            f.setExpandEntityReferences(false);
            f.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
            // Aucune déclaration de type de document : ni entité externe (XXE), ni expansion d'entités (milliard de
            // rires).
            f.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            f.setFeature("http://xml.org/sax/features/external-general-entities", false);
            f.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            f.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
            f.setAttribute(XMLConstants.ACCESS_EXTERNAL_DTD, "");
            f.setAttribute(XMLConstants.ACCESS_EXTERNAL_SCHEMA, "");
            return f;
        } catch (ParserConfigurationException e) {
            throw new IllegalStateException("Analyseur XML non sécurisable", e);
        }
    }

    /**
     * @throws mr.cjd.site.common.ApiError 422 si le fichier n'est pas un SVG exploitable ou dépasse 500 Ko
     */
    public Svg sanitize(byte[] bytes) {
        if (bytes.length > MAX_WEIGHT) {
            throw MediaErrors.svgTooHeavy();
        }
        Element root;
        try {
            var constructor = factory.newDocumentBuilder();
            constructor.setEntityResolver((publicId, systemId) -> {
                throw new SAXException("Ressource externe refusée");
            });
            constructor.setErrorHandler(null);
            root = constructor.parse(new ByteArrayInputStream(bytes)).getDocumentElement();
        } catch (SAXException | IOException | ParserConfigurationException | StackOverflowError e) {
            throw MediaErrors.svgNotAllowed();
        }
        if (!NS_SVG.equals(root.getNamespaceURI()) || !"svg".equals(root.getLocalName())) {
            throw MediaErrors.svgNotAllowed();
        }
        var output = new StringBuilder();
        try {
            writeElement(root, output, true, 0, new int[1]);
        } catch (StackOverflowError e) {
            throw MediaErrors.svgNotAllowed(); // imbrication démesurée : refusé comme un SVG abusif
        }
        var own = output.toString().getBytes(StandardCharsets.UTF_8);
        if (own.length > MAX_WEIGHT) {
            throw MediaErrors.svgTooHeavy();
        }
        int[] dimensions = dimensions(root);
        return new Svg(own, dimensions[0], dimensions[1]);
    }

    // ------------------------------------------------------------------ reconstruction

    private void writeElement(Element element, StringBuilder output, boolean root, int depth, int[] account) {
        if (depth > MAX_DEPTH || ++account[0] > ELEMENTS_MAX) {
            throw MediaErrors.svgNotAllowed();
        }
        var name = element.getLocalName();
        if (!NS_SVG.equals(element.getNamespaceURI()) || !ELEMENTS.contains(name)) {
            return; // élément inconnu ou d'un autre langage : supprimé avec tout ce qu'il contient
        }
        if (name.equals("style") && !safeStyleSheet(element.getTextContent())) {
            return;
        }
        var link = internalLink(element);
        if (name.equals("use") && link == null) {
            return; // `use` n'a de sens que vers un élément du même fichier
        }
        output.append('<').append(name);
        if (root) {
            output.append(" xmlns=\"").append(NS_SVG).append('"');
            if (link != null) {
                output.append(" xmlns:xlink=\"").append(NS_XLINK).append('"');
            }
        } else if (link != null) {
            output.append(" xmlns:xlink=\"").append(NS_XLINK).append('"');
        }
        var attributes = element.getAttributes();
        for (int i = 0; i < attributes.getLength(); i++) {
            var attribute = attributes.item(i);
            var local = attribute.getLocalName() != null ? attribute.getLocalName() : attribute.getNodeName();
            var ns = attribute.getNamespaceURI();
            var value = attribute.getNodeValue();
            if (ns != null && !ns.isEmpty()) {
                continue; // xmlns:*, xlink:href (traité plus bas), xml:* … rien d'autre n'est conservé
            }
            if (local.equals("style")) {
                var declarations = safeDeclarations(value);
                if (!declarations.isEmpty()) {
                    add(output, "style", declarations);
                }
            } else if (local.equals("href")) {
                continue; // `href` sans espace de noms : traité plus bas
            } else if (ATTRIBUTES.contains(local) && safeValue(value)) {
                add(output, local, value);
            }
        }
        if (link != null) {
            add(output, "xlink:href", link);
            add(output, "href", link);
        }
        output.append('>');
        for (var child = element.getFirstChild(); child != null; child = child.getNextSibling()) {
            if (child.getNodeType() == Node.ELEMENT_NODE) {
                writeElement((Element) child, output, false, depth + 1, account);
            } else if ((child.getNodeType() == Node.TEXT_NODE || child.getNodeType() == Node.CDATA_SECTION_NODE)
                    && TEXT.contains(name)) {
                output.append(escape(child.getNodeValue(), false));
            }
        }
        output.append("</").append(name).append('>');
    }

    /** Lien {@code href} ou {@code xlink:href} qui désigne un élément du même fichier ({@code #identifiant}). */
    private static String internalLink(Element element) {
        for (var value :
                new String[] {element.getAttributeNS(NS_XLINK, "href"), element.getAttributeNS(null, "href")}) {
            if (value != null && value.matches("#[\\w.:-]+")) {
                return value;
            }
        }
        return null;
    }

    private static void add(StringBuilder output, String name, String value) {
        output.append(' ')
                .append(name)
                .append("=\"")
                .append(escape(value, true))
                .append('"');
    }

    // ------------------------------------------------------------------ valeurs

    /** Une valeur est sûre si elle n'appelle ni script ni ressource extérieure ; {@code url(#id)} reste permis. */
    static boolean safeValue(String value) {
        var compact = value.replaceAll("[\\s\\p{Cntrl}]", "").toLowerCase(Locale.ROOT);
        if (compact.contains("javascript:")
                || compact.contains("data:")
                || compact.contains("expression(")
                || compact.contains("@import")
                || EXTERNAL_CSS_FUNCTIONS.matcher(compact).find()
                || compact.contains("<")
                || compact.contains("\\")) {
            return false;
        }
        var withoutLocalReferences = REFERENCE_LOCALE.matcher(value).replaceAll("");
        return !URL.matcher(withoutLocalReferences.toLowerCase(Locale.ROOT)).find();
    }

    /** Garde les déclarations {@code propriété: value} permises d'un attribut {@code style}. */
    private static String safeDeclarations(String style) {
        var kept = new StringBuilder();
        for (var declaration : style.split(";")) {
            int twoPoints = declaration.indexOf(':');
            if (twoPoints < 0) {
                continue;
            }
            var property = declaration.substring(0, twoPoints).strip().toLowerCase(Locale.ROOT);
            var value = declaration.substring(twoPoints + 1).strip();
            if (PROPERTIES.contains(property) && safeValue(value)) {
                kept.append(property).append(':').append(value).append(';');
            }
        }
        return kept.toString();
    }

    /** Une feuille de style est gardée seulement si elle est simple : pas d'{@code @}, d'{@code url(} ni d'échappement. */
    private static boolean safeStyleSheet(String css) {
        return CSS_SIMPLE.matcher(css).matches() && safeValue(css) && !css.contains("@");
    }

    private static String escape(String text, boolean attribute) {
        var sb = new StringBuilder(text.length());
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            switch (c) {
                case '&' -> sb.append("&amp;");
                case '<' -> sb.append("&lt;");
                case '>' -> sb.append("&gt;");
                case '"' -> sb.append(attribute ? "&quot;" : "\"");
                default -> {
                    if (c >= 0x20 || c == '\n' || c == '\t' || c == '\r') {
                        sb.append(c);
                    }
                }
            }
        }
        return sb.toString();
    }

    // ------------------------------------------------------------------ dimensions

    private static int[] dimensions(Element root) {
        var viewBox = root.getAttribute("viewBox").trim().split("[\\s,]+");
        if (viewBox.length == 4) {
            try {
                return new int[] {
                    (int) Math.round(Double.parseDouble(viewBox[2])), (int) Math.round(Double.parseDouble(viewBox[3]))
                };
            } catch (NumberFormatException e) {
                // repli sur width / height
            }
        }
        return new int[] {count(root.getAttribute("width")), count(root.getAttribute("height"))};
    }

    private static int count(String value) {
        var m = COUNT.matcher(value);
        return m.find() ? (int) Math.round(Double.parseDouble(m.group(1))) : 0;
    }
}
