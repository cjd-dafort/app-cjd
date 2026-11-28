package mr.cjd.site.publicsite;

import java.util.ArrayList;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.api.NewsApi;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Plan du site et consignes d'exploration (SPEC 008, FR-005, FR-013, R-12). Les adresses absolues viennent de
 * {@code cjd.site-url} (jamais codées en dur). Les pages de transparence n'y figurent que si un bilan est publié.
 */
@Service
public class SitemapService {

    private final String siteUrl;
    private final TransparencyPresence transparency;
    private final NewsApi news;

    SitemapService(@Value("${cjd.site-url}") String siteUrl, TransparencyPresence transparency, NewsApi news) {
        this.siteUrl = siteUrl.replaceAll("/+$", "");
        this.transparency = transparency;
        this.news = news;
    }

    public String sitemap() {
        var xml = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n")
                .append("<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\"")
                .append(" xmlns:xhtml=\"http://www.w3.org/1999/xhtml\">\n");
        for (var language : Language.values()) {
            var path = "/" + language.code();
            xml.append("  <url>\n    <loc>").append(escape(siteUrl + path)).append("</loc>\n");
            for (var alternative : Language.values()) {
                link(xml, alternative.code(), "/" + alternative.code());
            }
            link(xml, "x-default", "/fr");
            xml.append("  </url>\n");
        }
        var pages = new ArrayList<>(transparency.pages());
        pages.addAll(news.publicPaths()); // pages d'actualité en ligne (SPEC 010)
        for (var page : pages) {
            xml.append("  <url>\n    <loc>").append(escape(siteUrl + page)).append("</loc>\n  </url>\n");
        }
        return xml.append("</urlset>\n").toString();
    }

    public String robots() {
        return "User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\n\nSitemap: " + siteUrl + "/sitemap.xml\n";
    }

    private void link(StringBuilder xml, String hreflang, String path) {
        xml.append("    <xhtml:link rel=\"alternate\" hreflang=\"")
                .append(hreflang)
                .append("\" href=\"")
                .append(escape(siteUrl + path))
                .append("\"/>\n");
    }

    private static String escape(String text) {
        return text.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
    }
}
