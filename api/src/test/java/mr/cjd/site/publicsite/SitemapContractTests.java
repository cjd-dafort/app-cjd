package mr.cjd.site.publicsite;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.auth.AuthIntegrationTest;
import org.junit.jupiter.api.Test;

/** contracts/about-api.yaml : /api/public/sitemap.xml et /api/public/robots.txt, sans session. */
class SitemapContractTests extends AuthIntegrationTest {

    @Test
    void sitemapIsXmlWithTheConfiguredSiteAddressAndNoTransparencyYet() {
        var response = browser().get("/api/public/sitemap.xml");

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.header("Content-Type")).contains("xml");
        assertThat(response.header("Cache-Control")).contains("public");
        assertThat(response.body()).startsWith("<?xml").contains("/fr</loc>").contains("/ar</loc>");
        assertThat(response.body()).doesNotContain("transparence");
    }

    @Test
    void robotsIsPlainTextAndPointsToTheSitemap() {
        var response = browser().get("/api/public/robots.txt");

        assertThat(response.status()).isEqualTo(200);
        assertThat(response.header("Content-Type")).contains("text/plain");
        assertThat(response.body()).contains("Sitemap: ").contains("/sitemap.xml");
    }
}
