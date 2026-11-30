package mr.cjd.site.content.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** US1-2, FR-004 : seules gras, italique, listes et liens https apparaissent ; aucun HTML libre. */
class NewsMarkdownTest {

    @Test
    void boldItalicListAndHttpsLinkAreRendered() {
        var html = NewsMarkdown.render("**gras** et _italique_\n\n- un\n- deux\n\n[le club](https://cjd.example.org)");

        assertThat(html)
                .contains("<strong>gras</strong>")
                .contains("<em>italique</em>")
                .contains("<ul>\n<li>un</li>\n<li>deux</li>\n</ul>")
                .contains("href=\"https://cjd.example.org\"")
                .contains("rel=\"noopener nofollow\"")
                .contains(">le club</a>");
    }

    @Test
    void rawHtmlIsEscapedNotInterpreted() {
        var html = NewsMarkdown.render("Bonjour <script>alert(1)</script> <b onclick=x>gras</b>\n\n<div>bloc</div>");

        assertThat(html).doesNotContain("<script").doesNotContain("<b ").doesNotContain("<div");
        assertThat(html).contains("&lt;script&gt;");
    }

    @Test
    void linksThatAreNotHttpsBecomePlainText() {
        assertThat(NewsMarkdown.render("[clic](javascript:alert(1))"))
                .doesNotContain("<a")
                .contains("clic");
        assertThat(NewsMarkdown.render("[site](http://exemple.org)"))
                .doesNotContain("<a")
                .contains("site");
        assertThat(NewsMarkdown.render("[mail](mailto:x@y.z)")).doesNotContain("<a");
    }

    @Test
    void headingsImagesCodeAndQuotesStayText() {
        var html = NewsMarkdown.render("# Titre\n\n> citation\n\n![photo](https://x.org/a.jpg)\n\n`code`\n\n---");

        assertThat(html)
                .doesNotContain("<h1")
                .doesNotContain("<blockquote")
                .doesNotContain("<img")
                .doesNotContain("<code")
                .doesNotContain("<hr")
                .contains("photo")
                .contains("code");
    }

    @Test
    void singleLineBreakIsKept() {
        assertThat(NewsMarkdown.render("ligne 1\nligne 2")).contains("ligne 1<br />\nligne 2");
    }

    @Test
    void emptyTextGivesEmptyHtml() {
        assertThat(NewsMarkdown.render(null)).isEmpty();
        assertThat(NewsMarkdown.render("  ")).isEmpty();
    }
}
