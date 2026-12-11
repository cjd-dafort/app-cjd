package mr.cjd.site.publicsite;

import static org.assertj.core.api.Assertions.assertThat;

import mr.cjd.site.reports.ReportsIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** SC-004 : la page « Transparence » n'est dans le plan du site que publiée, et seulement dans ses langues. */
class SitemapTransparencyTests extends ReportsIntegrationTest {

    private String sitemap() {
        return expected(browser().get("/api/public/sitemap.xml"), HttpStatus.OK).body();
    }

    @Test
    void transparencyPagesFollowPublication() {
        assertThat(sitemap()).doesNotContain("/transparence");
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, day(1), 1_000, DONATION);
        int year = currentYear().start();
        expected(publish(admin, year), HttpStatus.OK);
        assertThat(sitemap()).contains("/fr/transparence").doesNotContain("/ar/transparence");
        expected(saveDraft(admin, year, ReportsIntegrationTest::completeArabic), HttpStatus.OK);
        expected(publish(admin, year), HttpStatus.OK);
        assertThat(sitemap()).contains("/fr/transparence").contains("/ar/transparence");
        expected(unpublish(admin, year), HttpStatus.OK);
        assertThat(sitemap()).doesNotContain("/transparence");
    }
}
