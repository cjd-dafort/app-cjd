package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import mr.cjd.site.auth.TestHttpClient;
import mr.cjd.site.content.infra.PreviewToken;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** US1-4, FR-011, R-04 : l'aperçu du constat montre sa version de travail, et seulement la sienne. */
class FindingsPreviewTests extends FindingsIntegrationTest {

    @Autowired
    private PreviewToken tokens;

    private static String tokenOf(String url) {
        var start = url.indexOf("preview=") + "preview=".length();
        var end = url.indexOf('#', start);
        return end < 0 ? url.substring(start) : url.substring(start, end);
    }

    private String linkPreview(TestHttpClient admin, String language) {
        var response = admin.get("/api/admin/findings/preview?lang=" + language);
        expected(response, HttpStatus.OK);
        assertThat(response.header("Cache-Control")).contains("no-store");
        return json(response).get("url").asText();
    }

    @Test
    void validTokenShowsWorkingVersionWithoutCache() {
        var admin = openSession("ADMIN").browser();
        saveAndReadVersion(admin, publishableInput().title("Constat en préparation", "ع"));

        var url = linkPreview(admin, "fr");

        assertThat(url).startsWith("http://localhost:4200/fr?preview=").endsWith("#findings");
        var response = readPublic("fr", tokenOf(url));
        expected(response, HttpStatus.OK);
        assertThat(json(response).get("title").asText()).isEqualTo("Constat en préparation");
        assertThat(json(response).get("preview").asBoolean()).isTrue();
        assertThat(response.header("Cache-Control")).contains("no-store");
    }

    @Test
    void previewLanguageDefaultsToFrench() {
        var admin = openSession("ADMIN").browser();

        var response = admin.get("/api/admin/findings/preview");

        expected(response, HttpStatus.OK);
        assertThat(json(response).get("url").asText()).startsWith("http://localhost:4200/fr?preview=");
    }

    @Test
    void findingsTokenDoesNotOpenHeroDraft() {
        var admin = openSession("ADMIN").browser();
        admin.put("/api/admin/hero", "{\"version\":0,\"title\":{\"fr\":\"Brouillon d'accroche\",\"ar\":null}}");

        var token = tokenOf(linkPreview(admin, "fr"));
        var hero = browser().get("/api/public/hero?lang=fr&preview=" + token);

        expected(hero, HttpStatus.OK);
        assertThat(json(hero).get("preview").asBoolean()).isFalse();
        assertThat(json(hero).get("title").isNull()).isTrue();
    }

    @Test
    void heroTokenDoesNotOpenFindingsDraft() {
        var admin = openSession("ADMIN").browser();
        saveAndReadVersion(admin, publishableInput());
        var heroToken = tokens.create(PreviewToken.HERO, Instant.now().plusSeconds(60));

        var response = readPublic("fr", heroToken);

        assertThat(json(response).get("preview").asBoolean()).isFalse();
        assertThat(json(response).get("title").isNull()).isTrue();
    }

    @Test
    void invalidOrExpiredTokenIsIgnored() {
        var admin = openSession("ADMIN").browser();
        saveAndReadVersion(admin, publishableInput());
        var expired = tokens.create(PreviewToken.FINDINGS, Instant.now().minusSeconds(1));

        for (var token : new String[] {"abc", expired}) {
            var response = readPublic("fr", token);
            expected(response, HttpStatus.OK);
            assertThat(json(response).get("preview").asBoolean()).isFalse();
            assertThat(json(response).get("title").isNull()).isTrue();
        }
    }
}
