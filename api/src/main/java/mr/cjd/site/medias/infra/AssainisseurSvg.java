package mr.cjd.site.medias.infra;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.parsers.ParserConfigurationException;
import mr.cjd.site.medias.domaine.ErreursMedias;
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
public class AssainisseurSvg {

    /** Un SVG propre et ses dimensions (0 quand le fichier n'en déclare pas). */
    public record Svg(byte[] octets, int largeur, int hauteur) {}

    static final String NS_SVG = "http://www.w3.org/2000/svg";
    static final String NS_XLINK = "http://www.w3.org/1999/xlink";
    /** Poids maximal d'un SVG accepté (R-07). */
    static final int POIDS_MAX = 500 * 1024;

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
    private static final Set<String> TEXTE = Set.of("title", "desc", "style", "text", "tspan");

    private static final Set<String> ATTRIBUTS = Set.of(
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
    private static final Set<String> PROPRIETES = Set.of(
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
    private static final Pattern FONCTIONS_CSS_EXTERNES =
            Pattern.compile("(image-set|image|src|cross-fade|element|paint)\\(|-moz-binding|behavior:");
    /** Profondeur et nombre d'éléments maximaux : un SVG de logo n'en a pas besoin de plus (revue sécurité M2). */
    private static final int PROFONDEUR_MAX = 32;

    private static final int ELEMENTS_MAX = 5000;
    private static final Pattern CSS_SIMPLE = Pattern.compile("[\\w\\s.#:;,{}%()'\"!>+*\\[\\]=/-]*");
    private static final Pattern NOMBRE = Pattern.compile("^\\s*(\\d+(?:\\.\\d+)?)");

    private final DocumentBuilderFactory fabrique = creerFabrique();

    private static DocumentBuilderFactory creerFabrique() {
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
     * @throws mr.cjd.site.commun.ErreurApi 422 si le fichier n'est pas un SVG exploitable ou dépasse 500 Ko
     */
    public Svg assainir(byte[] octets) {
        if (octets.length > POIDS_MAX) {
            throw ErreursMedias.svgTropLourd();
        }
        Element racine;
        try {
            var constructeur = fabrique.newDocumentBuilder();
            constructeur.setEntityResolver((publicId, systemId) -> {
                throw new SAXException("Ressource externe refusée");
            });
            constructeur.setErrorHandler(null);
            racine = constructeur.parse(new ByteArrayInputStream(octets)).getDocumentElement();
        } catch (SAXException | IOException | ParserConfigurationException | StackOverflowError e) {
            throw ErreursMedias.svgNonAutorise();
        }
        if (!NS_SVG.equals(racine.getNamespaceURI()) || !"svg".equals(racine.getLocalName())) {
            throw ErreursMedias.svgNonAutorise();
        }
        var sortie = new StringBuilder();
        try {
            ecrireElement(racine, sortie, true, 0, new int[1]);
        } catch (StackOverflowError e) {
            throw ErreursMedias.svgNonAutorise(); // imbrication démesurée : refusé comme un SVG abusif
        }
        var propre = sortie.toString().getBytes(StandardCharsets.UTF_8);
        if (propre.length > POIDS_MAX) {
            throw ErreursMedias.svgTropLourd();
        }
        int[] dimensions = dimensions(racine);
        return new Svg(propre, dimensions[0], dimensions[1]);
    }

    // ------------------------------------------------------------------ reconstruction

    private void ecrireElement(Element element, StringBuilder sortie, boolean racine, int profondeur, int[] compte) {
        if (profondeur > PROFONDEUR_MAX || ++compte[0] > ELEMENTS_MAX) {
            throw ErreursMedias.svgNonAutorise();
        }
        var nom = element.getLocalName();
        if (!NS_SVG.equals(element.getNamespaceURI()) || !ELEMENTS.contains(nom)) {
            return; // élément inconnu ou d'un autre langage : supprimé avec tout ce qu'il contient
        }
        if (nom.equals("style") && !feuilleDeStyleSure(element.getTextContent())) {
            return;
        }
        var lien = lienInterne(element);
        if (nom.equals("use") && lien == null) {
            return; // `use` n'a de sens que vers un élément du même fichier
        }
        sortie.append('<').append(nom);
        if (racine) {
            sortie.append(" xmlns=\"").append(NS_SVG).append('"');
            if (lien != null) {
                sortie.append(" xmlns:xlink=\"").append(NS_XLINK).append('"');
            }
        } else if (lien != null) {
            sortie.append(" xmlns:xlink=\"").append(NS_XLINK).append('"');
        }
        var attributs = element.getAttributes();
        for (int i = 0; i < attributs.getLength(); i++) {
            var attribut = attributs.item(i);
            var local = attribut.getLocalName() != null ? attribut.getLocalName() : attribut.getNodeName();
            var ns = attribut.getNamespaceURI();
            var valeur = attribut.getNodeValue();
            if (ns != null && !ns.isEmpty()) {
                continue; // xmlns:*, xlink:href (traité plus bas), xml:* … rien d'autre n'est conservé
            }
            if (local.equals("style")) {
                var declarations = declarationsSures(valeur);
                if (!declarations.isEmpty()) {
                    ajouter(sortie, "style", declarations);
                }
            } else if (local.equals("href")) {
                continue; // `href` sans espace de noms : traité plus bas
            } else if (ATTRIBUTS.contains(local) && valeurSure(valeur)) {
                ajouter(sortie, local, valeur);
            }
        }
        if (lien != null) {
            ajouter(sortie, "xlink:href", lien);
            ajouter(sortie, "href", lien);
        }
        sortie.append('>');
        for (var enfant = element.getFirstChild(); enfant != null; enfant = enfant.getNextSibling()) {
            if (enfant.getNodeType() == Node.ELEMENT_NODE) {
                ecrireElement((Element) enfant, sortie, false, profondeur + 1, compte);
            } else if ((enfant.getNodeType() == Node.TEXT_NODE || enfant.getNodeType() == Node.CDATA_SECTION_NODE)
                    && TEXTE.contains(nom)) {
                sortie.append(echapper(enfant.getNodeValue(), false));
            }
        }
        sortie.append("</").append(nom).append('>');
    }

    /** Lien {@code href} ou {@code xlink:href} qui désigne un élément du même fichier ({@code #identifiant}). */
    private static String lienInterne(Element element) {
        for (var valeur :
                new String[] {element.getAttributeNS(NS_XLINK, "href"), element.getAttributeNS(null, "href")}) {
            if (valeur != null && valeur.matches("#[\\w.:-]+")) {
                return valeur;
            }
        }
        return null;
    }

    private static void ajouter(StringBuilder sortie, String nom, String valeur) {
        sortie.append(' ')
                .append(nom)
                .append("=\"")
                .append(echapper(valeur, true))
                .append('"');
    }

    // ------------------------------------------------------------------ valeurs

    /** Une valeur est sûre si elle n'appelle ni script ni ressource extérieure ; {@code url(#id)} reste permis. */
    static boolean valeurSure(String valeur) {
        var compacte = valeur.replaceAll("[\\s\\p{Cntrl}]", "").toLowerCase(Locale.ROOT);
        if (compacte.contains("javascript:")
                || compacte.contains("data:")
                || compacte.contains("expression(")
                || compacte.contains("@import")
                || FONCTIONS_CSS_EXTERNES.matcher(compacte).find()
                || compacte.contains("<")
                || compacte.contains("\\")) {
            return false;
        }
        var sansReferencesLocales = REFERENCE_LOCALE.matcher(valeur).replaceAll("");
        return !URL.matcher(sansReferencesLocales.toLowerCase(Locale.ROOT)).find();
    }

    /** Garde les déclarations {@code propriété: valeur} permises d'un attribut {@code style}. */
    private static String declarationsSures(String style) {
        var gardees = new StringBuilder();
        for (var declaration : style.split(";")) {
            int deuxPoints = declaration.indexOf(':');
            if (deuxPoints < 0) {
                continue;
            }
            var propriete = declaration.substring(0, deuxPoints).strip().toLowerCase(Locale.ROOT);
            var valeur = declaration.substring(deuxPoints + 1).strip();
            if (PROPRIETES.contains(propriete) && valeurSure(valeur)) {
                gardees.append(propriete).append(':').append(valeur).append(';');
            }
        }
        return gardees.toString();
    }

    /** Une feuille de style est gardée seulement si elle est simple : pas d'{@code @}, d'{@code url(} ni d'échappement. */
    private static boolean feuilleDeStyleSure(String css) {
        return CSS_SIMPLE.matcher(css).matches() && valeurSure(css) && !css.contains("@");
    }

    private static String echapper(String texte, boolean attribut) {
        var sb = new StringBuilder(texte.length());
        for (int i = 0; i < texte.length(); i++) {
            char c = texte.charAt(i);
            switch (c) {
                case '&' -> sb.append("&amp;");
                case '<' -> sb.append("&lt;");
                case '>' -> sb.append("&gt;");
                case '"' -> sb.append(attribut ? "&quot;" : "\"");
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

    private static int[] dimensions(Element racine) {
        var viewBox = racine.getAttribute("viewBox").trim().split("[\\s,]+");
        if (viewBox.length == 4) {
            try {
                return new int[] {
                    (int) Math.round(Double.parseDouble(viewBox[2])), (int) Math.round(Double.parseDouble(viewBox[3]))
                };
            } catch (NumberFormatException e) {
                // repli sur width / height
            }
        }
        return new int[] {nombre(racine.getAttribute("width")), nombre(racine.getAttribute("height"))};
    }

    private static int nombre(String valeur) {
        var m = NOMBRE.matcher(valeur);
        return m.find() ? (int) Math.round(Double.parseDouble(m.group(1))) : 0;
    }
}
