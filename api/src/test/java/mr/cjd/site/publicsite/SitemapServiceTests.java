package mr.cjd.site.publicsite;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Optional;
import mr.cjd.site.common.Language;
import mr.cjd.site.content.api.NewsApi;
import mr.cjd.site.content.api.NewsDisplay;
import org.junit.jupiter.api.Test;

/** US6, FR-005, FR-013 : plan du site et consignes d'exploration. */
class SitemapServiceTests {

    private static SitemapService service(String siteUrl, List<String> transparencyPages) {
        return service(siteUrl, transparencyPages, List.of());
    }

    private static SitemapService service(String siteUrl, List<String> transparencyPages, List<String> newsPages) {
        return new SitemapService(siteUrl, () -> transparencyPages, new FixedNews(newsPages));
    }

    /** Actualités en ligne figées : seules leurs adresses servent au plan du site. */
    private record FixedNews(List<String> paths) implements NewsApi {
        @Override
        public List<NewsDisplay.Card> latest(Language language, int limit) {
            return List.of();
        }

        @Override
        public Optional<NewsDisplay.Page> page(String slug, Language language) {
            return Optional.empty();
        }

        @Override
        public List<String> missingArabic() {
            return List.of();
        }

        @Override
        public List<NewsTitle> titles() {
            return List.of();
        }

        @Override
        public List<String> publicPaths() {
            return paths;
        }
    }

    @Test
    void listsOnlinePagesOfNews() {
        var xml = service("https://exemple.org", List.of(), List.of("/fr/actualites/rentree", "/ar/actualites/rentree"))
                .sitemap();

        assertThat(xml)
                .contains("<loc>https://exemple.org/fr/actualites/rentree</loc>")
                .contains("<loc>https://exemple.org/ar/actualites/rentree</loc>");
    }

    @Test
    void listsBothLanguagesWithReciprocalAlternatives() {
        var xml = service("https://exemple.org", List.of()).sitemap();

        assertThat(xml).contains("<loc>https://exemple.org/fr</loc>").contains("<loc>https://exemple.org/ar</loc>");
        assertThat(xml.split("<url>").length - 1).isEqualTo(2);
        for (var hreflang : List.of("fr", "ar", "x-default")) {
            assertThat(xml).contains("hreflang=\"" + hreflang + "\"");
        }
        assertThat(xml).contains("<xhtml:link rel=\"alternate\" hreflang=\"ar\" href=\"https://exemple.org/ar\"/>");
        assertThat(xml)
                .contains("<xhtml:link rel=\"alternate\" hreflang=\"x-default\" href=\"https://exemple.org/fr\"/>");
    }

    @Test
    void transparencyIsAbsentWithoutAPublishedBalanceAndPresentWithOne() {
        assertThat(service("https://exemple.org", List.of()).sitemap()).doesNotContain("transparence");
        assertThat(service("https://exemple.org", List.of("/fr/transparence")).sitemap())
                .contains("<loc>https://exemple.org/fr/transparence</loc>");
    }

    @Test
    void ignoresTrailingSlashesAndEscapesAddresses() {
        var xml = service("https://exemple.org//", List.of("/fr/a&b")).sitemap();

        assertThat(xml).contains("<loc>https://exemple.org/fr</loc>").contains("/fr/a&amp;b");
        assertThat(xml).doesNotContain("org//");
    }

    @Test
    void robotsAllowsEverythingExceptTheApiAndTheBackoffice() {
        var robots = service("https://exemple.org/", List.of()).robots();

        assertThat(robots).contains("User-agent: *").contains("Allow: /");
        assertThat(robots).contains("Disallow: /api/").contains("Disallow: /admin");
        assertThat(robots).contains("Sitemap: https://exemple.org/sitemap.xml");
    }
}
