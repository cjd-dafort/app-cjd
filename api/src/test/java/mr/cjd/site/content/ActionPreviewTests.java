package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US1.4, R-07 : l'aperçu montre la version de travail d'une seule action, jamais en cache. */
class ActionPreviewTests extends ActionIntegrationTest {

    private String token(String url) {
        var start = url.indexOf("preview=") + "preview=".length();
        return url.substring(start, url.indexOf('#', start));
    }

    @Test
    void previewShowsDraftOfThatActionOnly() {
        var editor = openSession("EDITOR").browser();
        createAndPublish(editor, publishable("Publiée"));
        var draft = createId(editor, publishable("Brouillon"));

        var link = editor.get("/api/admin/actions/" + draft + "/preview?lang=fr");
        expected(link, HttpStatus.OK);
        assertThat(link.header("Cache-Control")).contains("no-store");
        var url = json(link).get("url").asText();
        assertThat(url).endsWith("#actions").contains("/fr?preview=");

        var response = readPublic("fr", token(url));
        assertThat(json(response).get("preview").asBoolean()).isTrue();
        assertThat(response.header("Cache-Control")).contains("no-store");
        assertThat(json(response).get("years").get(0).get("actions")).hasSize(2);
        assertThat(publicTitles("fr", 2025)).containsExactly("Publiée");
    }

    @Test
    void invalidTokenIsIgnored() {
        var response = readPublic("fr", "abc.def");
        expected(response, HttpStatus.OK);
        assertThat(json(response).get("preview").asBoolean()).isFalse();
    }
}
