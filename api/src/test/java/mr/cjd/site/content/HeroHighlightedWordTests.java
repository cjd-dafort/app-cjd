package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** US2 : le mot mis en valeur apparaît tel quel dans le titre de sa langue, sinon rien n'est enregistré (FR-006). */
class HeroHighlightedWordTests extends HeroIntegrationTest {

    private static String message(JsonNode problem, String field) {
        for (var error : problem.get("errors")) {
            if (error.get("field").asText().equals(field)) {
                return error.get("message").asText();
            }
        }
        return null;
    }

    @Test
    void wordMissingFromTitle() {
        var admin = openSession("ADMIN").browser();

        var response = save(admin, frenchInput().version(0).highlightedWord("inexistant", null));

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(message(json(response), "highlightedWord.fr")).isEqualTo("Doit apparaître tel quel dans le titre");
        assertThat(jdbc.queryForObject("select draft is null from hero", Boolean.class))
                .isTrue(); // rien n'est enregistré
    }

    @Test
    void sameRuleInArabicWithArabicTitle() {
        var admin = openSession("ADMIN").browser();

        var response = save(admin, frenchInput().version(0).highlightedWord("réussir", "كلمة غائبة"));

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(message(json(response), "highlightedWord.ar")).isEqualTo("Doit apparaître tel quel dans le titre");
        assertThat(message(json(response), "highlightedWord.fr")).isNull(); // le mot français est valide
    }

    @Test
    void arabicWordPresentInArabicTitleIsAccepted() {
        var admin = openSession("ADMIN").browser();

        var response = save(admin, frenchInput().version(0).highlightedWord("réussir", "النجاح"));

        expected(response, HttpStatus.OK);
    }

    @Test
    void wordAndTitleOfOtherLanguage() {
        var admin = openSession("ADMIN").browser();
        // « النجاح » figure dans le titre arabe, pas dans le titre français : refusé pour le français
        var response = save(admin, frenchInput().version(0).highlightedWord("النجاح", null));

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(message(json(response), "highlightedWord.fr")).isEqualTo("Doit apparaître tel quel dans le titre");
    }

    @Test
    void emptyWordAccepted() {
        var admin = openSession("ADMIN").browser();

        var response = save(admin, frenchInput().version(0).highlightedWord(null, "   "));

        expected(response, HttpStatus.OK); // pas de mise en valeur : le titre s'affichera en entier
    }

    @Test
    void nfcDecomposedEnteredWordIsAcceptedThenSavedComposed() {
        var admin = openSession("ADMIN").browser();
        var decomposed = "réussir"; // e + accent combinant, titre en é composé

        var response = save(admin, frenchInput().version(0).highlightedWord(decomposed, null));

        expected(response, HttpStatus.OK);
        assertThat(json(response)
                        .get("working")
                        .get("highlightedWord")
                        .get("fr")
                        .asText())
                .isEqualTo("réussir");
    }

    @Test
    void caseIsRespected() {
        var admin = openSession("ADMIN").browser();

        var response = save(admin, frenchInput().version(0).highlightedWord("Réussir", null));

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(message(json(response), "highlightedWord.fr")).isEqualTo("Doit apparaître tel quel dans le titre");
    }

    @Test
    void wordsEdgeWhitespaceIsIgnored() {
        var admin = openSession("ADMIN").browser();

        var response = save(admin, frenchInput().version(0).highlightedWord("  réussir ", null));

        expected(response, HttpStatus.OK);
    }

    @Test
    void wordWithoutTitleIsRejected() {
        var admin = openSession("ADMIN").browser();

        var response = save(admin, frenchInput().version(0).title(null, null).highlightedWord("réussir", null));

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(message(json(response), "highlightedWord.fr")).isEqualTo("Doit apparaître tel quel dans le titre");
    }

    @Test
    void titleModifiedAfterWord() {
        var admin = openSession("ADMIN").browser();
        var version = saveAndReadVersion(admin, frenchInput());

        // le nouveau titre ne contient plus le mot « réussir » déjà enregistré
        var response = save(admin, frenchInput().version(version).title("Un titre sans le mot", "ت"));

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(message(json(response), "highlightedWord.fr")).isEqualTo("Doit apparaître tel quel dans le titre");
        assertThat(json(readAdmin(admin)).get("working").get("title").get("fr").asText())
                .startsWith("Aidons chaque"); // l'ancienne version de travail est intacte
    }

    @Test
    void tooLongWordGetsOnlyOneError() {
        var admin = openSession("ADMIN").browser();

        var response = save(admin, frenchInput().version(0).highlightedWord("m".repeat(91), null));

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        var errors = json(response).get("errors");
        assertThat(errors).hasSize(1);
        assertThat(errors.get(0).get("message").asText()).isEqualTo("90 caractères au plus");
    }

    @Test
    void publishRechecksRule() {
        var admin = openSession("ADMIN").browser();
        // Brouillon forcé en base avec un mot absent du titre (contournement de l'écran et de l'enregistrement)
        jdbc.update(
                "update hero set draft = ?::jsonb, status = 'DRAFT', version = 1 where id = 1",
                "{\"title\":{\"fr\":\"Un titre\"},\"highlightedWord\":{\"fr\":\"absent\"},\"intro\":{\"fr\":\"Intro\"},"
                        + "\"button1\":{\"fr\":\"B1\"},\"button2\":{\"fr\":\"B2\"}}");

        var response = publish(admin, 1);

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(message(json(response), "highlightedWord.fr")).isEqualTo("Doit apparaître tel quel dans le titre");
        assertThat(json(readPublic("fr")).get("title").isNull()).isTrue(); // jamais publié (SC-004)
    }
}
