package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** Lecture publique de l'accroche : version publiée, par langue, jamais de texte d'une autre langue (FR-011, FR-012). */
class HeroDisplayTests extends HeroIntegrationTest {

    @Test
    void nothingPublished() {
        var response = readPublic("fr");

        expected(response, HttpStatus.OK); // première mise en ligne : pas d'erreur, des champs vides
        var body = json(response);
        for (var field : new String[] {"title", "highlightedWord", "intro", "button1", "button2", "photo"}) {
            assertThat(body.get(field).isNull()).as(field).isTrue();
        }
        assertThat(body.get("preview").asBoolean()).isFalse();
    }

    @Test
    void languagesAreIndependent() {
        var admin = openSession("ADMIN").browser();
        var version = saveAndReadVersion(admin, publishableInput().button1("Faire un don", null));
        expected(publish(admin, version), HttpStatus.OK);

        var fr = json(readPublic("fr"));
        var ar = json(readPublic("ar"));

        assertThat(fr.get("button1").asText()).isEqualTo("Faire un don");
        assertThat(ar.get("button1").isNull()).isTrue(); // jamais le français à la place
        assertThat(ar.get("title").asText()).startsWith("لنساعد");
        assertThat(ar.get("button2").asText()).isEqualTo("انضم متطوعًا");
        assertThat(fr.get("highlightedWord").asText()).isEqualTo("réussir");
        assertThat(ar.get("highlightedWord").asText()).isEqualTo("النجاح");
    }

    @Test
    void languageIsRequiredAndValidated() {
        var withoutLanguage = browser().get("/api/public/hero");
        var unknown = browser().get("/api/public/hero?lang=de");

        expected(withoutLanguage, HttpStatus.BAD_REQUEST);
        expected(unknown, HttpStatus.BAD_REQUEST);
        assertThat(json(unknown).get("detail").asText()).isEqualTo("La langue demandée doit être « fr » ou « ar ».");
    }

    @Test
    void publicResponseIsCachedForThirtySeconds() {
        var response = readPublic("fr");

        assertThat(response.header("Cache-Control")).contains("public").contains("max-age=30");
    }
}
