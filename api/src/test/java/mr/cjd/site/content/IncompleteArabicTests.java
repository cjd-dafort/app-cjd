package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** US4-5 : un arabe incomplet n'empêche pas de publier, mais il est signalé (FR-009). */
class IncompleteArabicTests extends HeroIntegrationTest {

    private static List<String> texts(JsonNode array) {
        var list = new ArrayList<String>();
        array.forEach(n -> list.add(n.asText()));
        return list;
    }

    private static List<String> fields(JsonNode warnings) {
        var list = new ArrayList<String>();
        warnings.forEach(n -> list.add(n.get("field").asText()));
        return list;
    }

    @Test
    void emptyArFields() {
        var admin = openSession("ADMIN").browser();
        saveAndReadVersion(
                admin,
                publishableInput()
                        .title("Aidons chaque élève de Dafort à réussir ses examens.", null)
                        .highlightedWord("réussir", null) // FR renseigné, AR vide
                        .button2("Devenir bénévole", null));

        var body = json(readAdmin(admin));

        assertThat(texts(body.get("emptyArFields"))).containsExactly("title", "highlightedWord", "button2");
    }

    @Test
    void fieldEmptyOnBothSidesIsNotFlagged() {
        var admin = openSession("ADMIN").browser();
        saveAndReadVersion(admin, publishableInput().highlightedWord(null, null).button2("Contact", "اتصل"));

        var body = json(readAdmin(admin));

        assertThat(texts(body.get("emptyArFields"))).doesNotContain("highlightedWord");
    }

    @Test
    void highlightedWordCountsOnlyIfFrenchWordIsFilled() {
        var admin = openSession("ADMIN").browser();
        saveAndReadVersion(admin, publishableInput().highlightedWord(null, null));
        assertThat(json(readAdmin(admin)).get("arCompleteness").get("total").asInt())
                .isEqualTo(4);

        saveAndReadVersion(admin, publishableInput()); // mot « réussir » renseigné en FR et en AR
        assertThat(json(readAdmin(admin)).get("arCompleteness").get("total").asInt())
                .isEqualTo(5);
    }

    @Test
    void arCompleteness() {
        var admin = openSession("ADMIN").browser();
        saveAndReadVersion(
                admin,
                publishableInput()
                        .title("Aidons chaque élève de Dafort à réussir ses examens.", null)
                        .highlightedWord(null, null)
                        .button2("Contact", null));

        var completeness = json(readAdmin(admin)).get("arCompleteness");

        // titre, intro, bouton1, bouton2 renseignés en français ; l'arabe manque pour titre et bouton2 : « 2 / 4 ».
        assertThat(completeness.get("filled").asInt()).isEqualTo(2);
        assertThat(completeness.get("total").asInt()).isEqualTo(4);
    }

    @Test
    void incompleteArabicWarns() {
        var admin = openSession("ADMIN").browser();
        var version = saveAndReadVersion(
                admin,
                publishableInput()
                        .title("Aidons chaque élève de Dafort à réussir ses examens.", null)
                        .highlightedWord(null, null)
                        .button1("Faire un don", null));

        var response = publish(admin, version);

        expected(response, HttpStatus.OK); // la publication réussit
        var warnings = json(response).get("warnings");
        assertThat(fields(warnings)).containsExactly("title", "button1");
        assertThat(warnings.get(0).get("message").asText())
                .startsWith("Version arabe incomplète")
                .contains("Titre");
        assertThat(json(readPublic("ar")).get("title").isNull()).isTrue(); // l'arabe affiche le repère
    }

    @Test
    void completeArabicWithoutWarning() {
        var admin = openSession("ADMIN").browser();
        var version = saveAndReadVersion(admin, publishableInput());

        var response = publish(admin, version);

        expected(response, HttpStatus.OK);
        assertThat(json(response).get("warnings")).isEmpty();
        assertThat(json(response).get("hero").get("emptyArFields")).isEmpty();
    }
}
