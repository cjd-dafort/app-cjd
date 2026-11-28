package mr.cjd.site.content.domain;

import java.util.Map;
import java.util.Set;
import org.commonmark.node.Code;
import org.commonmark.node.Image;
import org.commonmark.node.Link;
import org.commonmark.node.ListBlock;
import org.commonmark.node.Node;
import org.commonmark.node.Text;
import org.commonmark.parser.Parser;
import org.commonmark.renderer.NodeRenderer;
import org.commonmark.renderer.html.HtmlNodeRendererContext;
import org.commonmark.renderer.html.HtmlRenderer;
import org.commonmark.renderer.html.HtmlWriter;

/**
 * Markdown restreint des actualités (FR-004, research.md R2) : gras, italique, listes et liens {@code https}, rien
 * d'autre. Le HTML saisi est échappé (affiché en texte) ; titres, citations, blocs de code et séparateurs ne sont pas
 * reconnus et restent du texte ; une image devient son texte alternatif ; un lien qui n'est pas {@code https:} devient
 * son texte. Un retour à la ligne simple est conservé ({@code <br>}), comme l'écrit un éditeur au téléphone.
 *
 * <p>Balises produites : {@code p, strong, em, ul, ol, li, a, br}.
 */
public final class NewsMarkdown {

    private static final Parser PARSER =
            Parser.builder().enabledBlockTypes(Set.of(ListBlock.class)).build();

    private static final HtmlRenderer RENDERER = HtmlRenderer.builder()
            .escapeHtml(true)
            .sanitizeUrls(true)
            .softbreak("<br />\n")
            .nodeRendererFactory(Restricted::new)
            .build();

    private NewsMarkdown() {}

    /** HTML nettoyé d'un texte Markdown ; chaîne vide pour {@code null}. */
    public static String render(String markdown) {
        if (markdown == null || markdown.isBlank()) {
            return "";
        }
        return RENDERER.render(PARSER.parse(markdown));
    }

    /** Remplace le rendu des liens, des images et du code en ligne. */
    private static final class Restricted implements NodeRenderer {

        private final HtmlNodeRendererContext context;
        private final HtmlWriter html;

        Restricted(HtmlNodeRendererContext context) {
            this.context = context;
            this.html = context.getWriter();
        }

        @Override
        public Set<Class<? extends Node>> getNodeTypes() {
            return Set.of(Link.class, Image.class, Code.class);
        }

        @Override
        public void render(Node node) {
            switch (node) {
                case Link link
                when link.getDestination() != null && link.getDestination().startsWith("https://") -> {
                    html.tag(
                            "a",
                            Map.of(
                                    "href", context.encodeUrl(link.getDestination()),
                                    "rel", "noopener nofollow",
                                    "target", "_blank"));
                    children(link);
                    html.tag("/a");
                }
                case Link link -> children(link);
                case Image image -> html.text(plainText(image));
                case Code code -> html.text(code.getLiteral());
                default -> children(node);
            }
        }

        private void children(Node parent) {
            var child = parent.getFirstChild();
            while (child != null) {
                var next = child.getNext();
                context.render(child);
                child = next;
            }
        }

        private static String plainText(Node node) {
            var text = new StringBuilder();
            var child = node.getFirstChild();
            while (child != null) {
                if (child instanceof Text t) {
                    text.append(t.getLiteral());
                } else {
                    text.append(plainText(child));
                }
                child = child.getNext();
            }
            return text.toString();
        }
    }
}
