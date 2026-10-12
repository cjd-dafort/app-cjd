package mr.cjd.site.publicsite;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

/** US6, FR-005, FR-013 : plan du site et consignes d'exploration. */
class SitemapServiceTests {

    private static SitemapService service(String siteUrl, List<String> transparencyPages) {
        return new SitemapService(siteUrl, () -> transparencyPages);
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
