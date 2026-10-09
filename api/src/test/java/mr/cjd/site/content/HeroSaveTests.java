package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** US1 : « Enregistrer » sauvegarde la version de travail, le site ne change pas (FR-003, FR-007, FR-014). */
class HeroSaveTests extends HeroIntegrationTest {

    private static List<String> fieldsInError(JsonNode problem) {
        var fields = new java.util.ArrayList<String>();
        problem.get("errors").forEach(e -> fields.add(e.get("field").asText()));
        return fields;
    }

    @Test
    void siteUnchanged() {
        var admin = openSession("ADMIN").browser();
        readPublic("fr"); // le cache public contient déjà « rien de publié »

        var response = save(admin, frenchInput().version(0));

        expected(response, HttpStatus.OK);
        var published = json(readPublic("fr"));
        assertThat(published.get("title").isNull()).isTrue();
        assertThat(published.get("preview").asBoolean()).isFalse();
        assertThat(json(response).get("status").asText()).isEqualTo("DRAFT");
        assertThat(json(response).get("working").get("title").get("fr").asText())
                .startsWith("Aidons chaque");
    }

    @Test
    void lengthLimitsAreRejected() {
        var admin = openSession("ADMIN").browser();
        var input = frenchInput()
                .version(0)
                .title("t".repeat(91), "ت")
                .highlightedWord(null, null)
                .intro("ok", "ا".repeat(221))
                .button1("b".repeat(25), "ب");

        var response = save(admin, input);

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        var problem = json(response);
        assertThat(fieldsInError(problem)).containsExactly("title.fr", "intro.ar", "button1.fr");
        assertThat(problem.get("errors").get(0).get("message").asText()).isEqualTo("90 caractères au plus");
        assertThat(problem.get("errors").get(1).get("message").asText()).isEqualTo("220 caractères au plus");
        assertThat(problem.get("errors").get(2).get("message").asText()).isEqualTo("24 caractères au plus");
        // rien n'est modifié (FR-014)
        assertThat(jdbc.queryForObject("select draft is null from hero", Boolean.class))
                .isTrue();
        assertThat(currentVersion(admin)).isZero();
    }

    @Test
    void limitsAreExactToTheCodePoint() {
        var admin = openSession("ADMIN").browser();

        var response = save(
                admin,
                frenchInput()
                        .version(0)
                        .title("t".repeat(90), "ت".repeat(90))
                        .highlightedWord(null, null)
                        .intro("i".repeat(220), "ا".repeat(220))
                        .button1("b".repeat(24), "ب".repeat(24)));

        expected(response, HttpStatus.OK);
    }

    @Test
    void singleErrorCancelsEverything() {
        var admin = openSession("ADMIN").browser();
        var input = frenchInput().version(0).button2("b".repeat(25), "ب"); // un champ invalide, les autres valides

        var response = save(admin, input);

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(jdbc.queryForObject("select draft is null and status = 'DRAFT' from hero", Boolean.class))
                .isTrue();
        assertThat(auditLogActions()).doesNotContain("hero.saved");
    }

    @Test
    void entirelyEmptyInputCanBeSaved() {
        var admin = openSession("ADMIN").browser();

        var response = save(admin, new InputData().version(0));

        expected(response, HttpStatus.OK); // FR-017 : l'enregistrement reste possible avec des champs vides
        assertThat(json(response).get("version").asInt()).isZero();
    }

    @Test
    void bidirectionalFormattingCharactersAreRejected() {
        var admin = openSession("ADMIN").browser();

        var response =
                save(admin, frenchInput().version(0).title("Titre‮Inverse", "ت").highlightedWord(null, null));

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(fieldsInError(json(response))).containsExactly("title.fr");
        assertThat(json(response).get("errors").get(0).get("message").asText()).isEqualTo("Caractères non autorisés");
    }

    @Test
    void textsAreCleanedOnSave() {
        var admin = openSession("ADMIN").browser();

        var response = save(
                admin,
                frenchInput()
                        .version(0)
                        .title("  Aidons \n  chaque   élève  ", "   ")
                        .highlightedWord(null, null));

        expected(response, HttpStatus.OK);
        var working = json(response).get("working");
        assertThat(working.get("title").get("fr").asText()).isEqualTo("Aidons chaque élève");
        assertThat(working.get("title").get("ar").isNull()).isTrue(); // texte blanc = vide
    }

    @Test
    void versionIsRequired() {
        var admin = openSession("ADMIN").browser();

        var response = admin.put("/api/admin/hero", "{\"title\":{\"fr\":\"Titre\"}}");

        expected(response, HttpStatus.BAD_REQUEST);
    }

    @Test
    void savingWithoutChangeChangesNeitherVersionNorAuthor() {
        var admin = openSession("ADMIN").browser();
        var first = save(admin, frenchInput().version(0));
        var version = json(first).get("version").asInt();

        var seconde = save(admin, frenchInput().version(version));

        expected(seconde, HttpStatus.OK);
        assertThat(json(seconde).get("version").asInt()).isEqualTo(version);
        assertThat(json(seconde).get("updatedAt")).isEqualTo(json(first).get("updatedAt"));
    }
}
