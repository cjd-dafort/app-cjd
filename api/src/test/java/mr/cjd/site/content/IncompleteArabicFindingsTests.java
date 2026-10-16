package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** US4-5, FR-012 : l'écran connaît les champs arabes vides avant de publier. */
class IncompleteArabicFindingsTests extends FindingsIntegrationTest {

    @Test
    void emptyArFieldsAreListedInAdminRead() {
        var admin = openSession("ADMIN").browser();
        var input = new InputData()
                .title("Titre", null)
                .explanation("Texte", "نص")
                .keyFigure("1", "chiffre", null)
                .examResult(1, 2, "résultat", "نتيجة");

        saveAndReadVersion(admin, input);

        var fields = json(readAdmin(admin)).get("emptyArFields");
        assertThat(fields).hasSize(2);
        assertThat(fields.get(0).asText()).isEqualTo("title");
        assertThat(fields.get(1).asText()).isEqualTo("keyFigures[0].label");
    }

    @Test
    void completeArabicGivesNoField() {
        var admin = openSession("ADMIN").browser();

        saveAndReadVersion(admin, publishableInput());

        assertThat(json(readAdmin(admin)).get("emptyArFields")).isEmpty();
    }
}
