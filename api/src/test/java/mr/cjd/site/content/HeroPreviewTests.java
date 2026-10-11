package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import mr.cjd.site.content.infra.PreviewToken;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

/** US1 : « Aperçu » ouvre la vraie page avec la version de travail grâce à un jeton signé et court (FR-005, R-04). */
class HeroPreviewTests extends HeroIntegrationTest {

    @Autowired
    private PreviewToken tokens;

    private String tokenOf(String url) {
        return url.substring(url.indexOf("preview=") + "preview=".length());
    }

    private String linkPreview(mr.cjd.site.auth.TestHttpClient admin, String language) {
        var response = admin.get("/api/admin/hero/preview?lang=" + language);
        expected(response, HttpStatus.OK);
        assertThat(response.header("Cache-Control")).contains("no-store");
        return json(response).get("url").asText();
    }

    @Test
    void draftWithValidToken() {
        var admin = openSession("ADMIN").browser();
        saveAndReadVersion(
                admin, publishableInput().title("Titre en préparation", "ت").highlightedWord(null, null));

        var url = linkPreview(admin, "fr");

        assertThat(url).startsWith("http://localhost:4200/fr?preview=");
        var response = readPublic("fr", tokenOf(url));
        expected(response, HttpStatus.OK);
        assertThat(json(response).get("title").asText()).isEqualTo("Titre en préparation");
        assertThat(json(response).get("preview").asBoolean()).isTrue();
        assertThat(response.header("Cache-Control")).contains("no-store");
    }

    @Test
    void previewAddressFollowsRequestedLanguage() {
        var admin = openSession("ADMIN").browser();

        assertThat(linkPreview(admin, "ar")).startsWith("http://localhost:4200/ar?preview=");
    }

    @Test
    void validTokenWithoutSession() {
        var admin = openSession("ADMIN").browser();
        saveAndReadVersion(
                admin, publishableInput().title("Titre en préparation", "ت").highlightedWord(null, null));
        var token = tokenOf(linkPreview(admin, "fr"));

        // US1-6 : une autre personne, sans aucune session, ouvre le lien avant son expiration
        var otherPerson = browser().get("/api/public/hero?lang=fr&preview=" + token);

        assertThat(json(otherPerson).get("title").asText()).isEqualTo("Titre en préparation");
        assertThat(json(otherPerson).get("preview").asBoolean()).isTrue();
    }

    @Test
    void expiredToken() {
        var admin = openSession("ADMIN").browser();
        saveAndReadVersion(
                admin, publishableInput().title("Titre en préparation", "ت").highlightedWord(null, null));
        var expire = tokens.create(PreviewToken.HERO, Instant.now().minusSeconds(1));

        var response = readPublic("fr", expire);

        expected(response, HttpStatus.OK); // jamais d'erreur : la version publiée, sans bandeau
        assertThat(json(response).get("title").isNull()).isTrue();
        assertThat(json(response).get("preview").asBoolean()).isFalse();
        assertThat(response.header("Cache-Control")).contains("max-age=30");
    }

    @Test
    void forgedToken() {
        var admin = openSession("ADMIN").browser();
        saveAndReadVersion(
                admin, publishableInput().title("Titre en préparation", "ت").highlightedWord(null, null));
        var token = tokenOf(linkPreview(admin, "fr"));
        var forged = forge(token);

        var response = readPublic("fr", forged);

        expected(response, HttpStatus.OK);
        assertThat(json(response).get("title").isNull()).isTrue();
        assertThat(json(response).get("preview").asBoolean()).isFalse();
    }

    @Test
    void missingOrEmptyToken() {
        var admin = openSession("ADMIN").browser();
        saveAndReadVersion(
                admin, publishableInput().title("Titre en préparation", "ت").highlightedWord(null, null));

        for (var response : new mr.cjd.site.auth.TestHttpClient.Reply[] {
            browser().get("/api/public/hero?lang=fr"),
            browser().get("/api/public/hero?lang=fr&preview="),
            browser().get("/api/public/hero?lang=fr&preview=n-importe-quoi"),
            browser().get("/api/public/hero?lang=fr&preview=" + "x".repeat(2000))
        }) {
            expected(response, HttpStatus.OK);
            assertThat(json(response).get("title").isNull()).isTrue();
            assertThat(json(response).get("preview").asBoolean()).isFalse();
        }
    }

    @Test
    void previewDoesNotLeakIntoCache() {
        var admin = openSession("ADMIN").browser();
        readPublic("fr"); // cache : rien de publié
        saveAndReadVersion(
                admin, publishableInput().title("Titre en préparation", "ت").highlightedWord(null, null));
        var token = tokenOf(linkPreview(admin, "fr"));

        assertThat(json(readPublic("fr", token)).get("title").asText()).isEqualTo("Titre en préparation");

        // la lecture suivante, sans jeton, ne doit pas voir l'aperçu
        assertThat(json(readPublic("fr")).get("title").isNull()).isTrue();
    }

    @Test
    void unknownLanguage() {
        var admin = openSession("ADMIN").browser();

        var response = admin.get("/api/admin/hero/preview?lang=de");

        expected(response, HttpStatus.BAD_REQUEST);
        assertThat(json(response).get("detail").asText()).isEqualTo("La langue demandée doit être « fr » ou « ar ».");
    }

    /**
     * Modifie un caractère au milieu de la signature. Pas le dernier : en base64url sans remplissage, ses bits de poids
     * faible sont ignorés au décodage, et « A » → « B » pourrait donner la même signature (test instable).
     */
    private static String forge(String token) {
        var position = token.length() - 5;
        var replaced = token.charAt(position) == 'A' ? 'B' : 'A';
        return token.substring(0, position) + replaced + token.substring(position + 1);
    }
}
