package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US1-1, US2 : « Enregistrer » garde la version de travail complète, dans l'ordre ; le site ne change pas. */
class FindingsSaveTests extends FindingsIntegrationTest {

    @Test
    void savingDoesNotChangeSite() {
        var admin = openSession("ADMIN").browser();
        readPublic("fr"); // le cache public contient déjà « rien de publié »

        var response = save(admin, publishableInput().version(0));

        expected(response, HttpStatus.OK);
        var body = json(response);
        assertThat(body.get("status").asText()).isEqualTo("DRAFT");
        assertThat(body.get("working").get("keyFigures")).hasSize(2);
        assertThat(body.get("working").get("examResults")).hasSize(2);
        var published = json(readPublic("fr"));
        assertThat(published.get("title").isNull()).isTrue();
        assertThat(published.get("keyFigures")).isEmpty();
        assertThat(published.get("examResults")).isEmpty();
    }

    @Test
    void orderOfResultsIsKept() {
        var admin = openSession("ADMIN").browser();
        var input = publishableInput()
                .clearExamResults()
                .examResult(3, 10, "troisième", "ثالث")
                .examResult(1, 10, "premier", "أول")
                .examResult(2, 10, "deuxième", "ثاني");

        saveAndReadVersion(admin, input);

        var results = json(readAdmin(admin)).get("working").get("examResults");
        assertThat(results.get(0).get("label").get("fr").asText()).isEqualTo("troisième");
        assertThat(results.get(1).get("label").get("fr").asText()).isEqualTo("premier");
        assertThat(results.get(2).get("label").get("fr").asText()).isEqualTo("deuxième");
    }

    @Test
    void removingResultKeepsOthers() {
        var admin = openSession("ADMIN").browser();
        saveAndReadVersion(admin, publishableInput());

        saveAndReadVersion(admin, publishableInput().clearExamResults().examResult(11, 23, "2025", "٢٠٢٥"));

        assertThat(json(readAdmin(admin)).get("working").get("examResults")).hasSize(1);
    }

    @Test
    void admittedAboveTotalIsRejectedAndNothingSaved() {
        var admin = openSession("ADMIN").browser();
        var input = publishableInput().title("Titre modifié", "ع").examResult(40, 34, "faux", "خطأ");

        var response = save(admin, input.version(0));

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(fieldErrors(response))
                .containsEntry("examResults[2].admitted", "Le nombre d'admis ne peut pas dépasser le total");
        assertThat(jdbc.queryForObject("select draft is null from findings", Boolean.class))
                .isTrue();
    }

    @Test
    void thirdKeyFigureAndNinthResultAreRejected() {
        var admin = openSession("ADMIN").browser();
        var input = publishableInput().keyFigure("3", "trop", "كثير");
        for (int i = 0; i < 7; i++) {
            input.examResult(1, 2, "r" + i, "ن");
        }

        var response = save(admin, input.version(0));

        // Refusée dès la lecture du corps (@Size), sans parcourir les éléments (revue de sécurité).
        expected(response, HttpStatus.BAD_REQUEST);
        assertThat(fieldErrors(response))
                .containsEntry("keyFigures", "2 maximum")
                .containsEntry("examResults", "8 maximum");
    }

    @Test
    void textIsStoredAsPlainTextNotMarkup() {
        var admin = openSession("ADMIN").browser();

        saveAndReadVersion(admin, publishableInput().title("<script>alert(1)</script>", "ع"));

        assertThat(json(readAdmin(admin)).get("working").get("title").get("fr").asText())
                .isEqualTo("<script>alert(1)</script>");
    }
}
