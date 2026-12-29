package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US1-2, FR-003, FR-012 : « Publier » remplace la version en ligne, à condition que le français soit complet. */
class FindingsPublicationTests extends FindingsIntegrationTest {

    @Test
    void publishedValuesAppearOnSite() {
        var admin = openSession("ADMIN").browser();
        readPublic("fr"); // cache rempli avant la publication

        expected(saveAndPublish(admin, publishableInput()), HttpStatus.OK);

        var site = json(readPublic("fr"));
        assertThat(site.get("title").asText()).startsWith("En 2024-2025");
        assertThat(site.get("keyFigures").get(1).get("value").asText()).isEqualTo("14 %");
        assertThat(site.get("examResults").get(0).get("admitted").asInt()).isEqualTo(11);
        assertThat(site.get("examResults").get(0).get("total").asInt()).isEqualTo(34);
        assertThat(json(readAdmin(admin)).get("status").asText()).isEqualTo("PUBLISHED");
    }

    @Test
    void modifiedValueReplacesPublishedOne() {
        var admin = openSession("ADMIN").browser();
        expected(saveAndPublish(admin, publishableInput()), HttpStatus.OK);

        var modified = new InputData()
                .title("En 2024-2025, aucun élève de Dafort n'a obtenu le brevet.", "في 2024-2025، لم ينجح أي تلميذ")
                .explanation("Nous avons répondu par des cours de soutien.", "وكان ردّنا دروس دعم")
                .keyFigure("0 %", "de réussite au brevet", "نسبة النجاح في شهادة الإعدادية")
                .keyFigure("15 %", "au concours d'entrée au collège", "في مسابقة دخول السنة الأولى إعدادي");
        expected(saveAndPublish(admin, modified), HttpStatus.OK);

        var site = json(readPublic("fr"));
        assertThat(site.get("keyFigures").get(1).get("value").asText()).isEqualTo("15 %");
        assertThat(site.get("examResults")).isEmpty();
    }

    @Test
    void nothingToPublishGives409() {
        var admin = openSession("ADMIN").browser();

        var response = publish(admin, currentVersion(admin));

        expected(response, HttpStatus.CONFLICT);
        assertThat(json(response).get("detail").asText()).isEqualTo("Aucune modification à publier");
    }

    @Test
    void missingFrenchBlocksPublicationButDraftIsKept() {
        var admin = openSession("ADMIN").browser();
        var input = new InputData().title(null, "عنوان").keyFigure("1", null, "ب");

        var response = saveAndPublish(admin, input);

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(fieldErrors(response))
                .containsEntry("title.fr", "À renseigner pour publier")
                .containsEntry("explanation.fr", "À renseigner pour publier")
                .containsEntry("keyFigures[0].label.fr", "À renseigner pour publier");
        assertThat(jdbc.queryForObject(
                        "select draft is not null and published_at is null from findings", Boolean.class))
                .isTrue();
    }

    @Test
    void unconfirmedResultBlocksPublicationButDraftIsKept() {
        var admin = openSession("ADMIN").browser();
        var input = publishableInput().examResult(null, 73, "brevet 2026", "شهادة 2026", true);

        var response = saveAndPublish(admin, input);

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(fieldErrors(response)).containsEntry("examResults[2].admitted", "Un chiffre reste à confirmer");
        assertThat(jdbc.queryForObject(
                        "select draft is not null and published_at is null from findings", Boolean.class))
                .isTrue();
    }

    @Test
    void publishingWithEmptyListsIsAllowed() {
        var admin = openSession("ADMIN").browser();
        var input = new InputData().title("Titre", "عنوان").explanation("Texte", "نص");

        expected(saveAndPublish(admin, input), HttpStatus.OK);

        var site = json(readPublic("fr"));
        assertThat(site.get("keyFigures")).isEmpty();
        assertThat(site.get("examResults")).isEmpty();
    }

    @Test
    void incompleteArabicGivesWarningsNotRefusal() {
        var admin = openSession("ADMIN").browser();
        var input = publishableInput().examResult(57, 73, "brevet 2026", null, false);

        var response = saveAndPublish(admin, input);

        expected(response, HttpStatus.OK);
        var warnings = json(response).get("warnings");
        assertThat(warnings).hasSize(1);
        assertThat(warnings.get(0).get("field").asText()).isEqualTo("examResults[2].label");
        assertThat(warnings.get(0).get("message").asText()).contains("Résultat 3");
    }
}
