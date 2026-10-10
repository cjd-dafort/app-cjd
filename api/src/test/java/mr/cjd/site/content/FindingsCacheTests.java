package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-013 : la lecture publique est en cache court, vidé dès la publication validée. */
class FindingsCacheTests extends FindingsIntegrationTest {

    @Test
    void publicReadIsCachedPublicly() {
        var response = readPublic("fr");

        assertThat(response.header("Cache-Control")).contains("max-age=30").contains("public");
    }

    @Test
    void publicationClearsCacheImmediately() {
        var admin = openSession("ADMIN").browser();
        expected(saveAndPublish(admin, publishableInput()), HttpStatus.OK);
        assertThat(json(readPublic("fr")).get("keyFigures").get(1).get("value").asText())
                .isEqualTo("14 %");

        var input = new InputData()
                .title("Titre", "عنوان")
                .explanation("Texte", "نص")
                .keyFigure("15 %", "concours", "مسابقة");
        expected(saveAndPublish(admin, input), HttpStatus.OK);

        assertThat(json(readPublic("fr")).get("keyFigures").get(0).get("value").asText())
                .isEqualTo("15 %");
    }
}
