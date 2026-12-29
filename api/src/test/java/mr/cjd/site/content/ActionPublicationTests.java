package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US1, US3, US5, FR-003, FR-004, FR-013, SC-002, SC-003 : cycle de publication d'une action. */
class ActionPublicationTests extends ActionIntegrationTest {

    @Test
    void savingWithoutFrenchTitleIsRefused() {
        var editor = openSession("EDITOR").browser();

        var response = create(editor, new InputData().title(null, "عنوان"));

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(fieldErrors(response)).containsEntry("title.fr", "Le titre est obligatoire");
        assertThat(json(list(editor)).get("actions")).isEmpty();
    }

    @Test
    void draftIsNeverVisibleOnSite() {
        var editor = openSession("EDITOR").browser();
        createId(editor, publishable("Journée d'orientation"));

        assertThat(json(readPublic("fr")).get("years")).isEmpty();
    }

    @Test
    void publishedActionAppearsInItsSchoolYearInBothLanguages() {
        var editor = openSession("EDITOR").browser();

        createAndPublish(editor, publishable("Journée d'orientation").schoolYear(2025));

        var years = json(readPublic("fr")).get("years");
        assertThat(years).hasSize(1);
        assertThat(years.get(0).get("label").asText()).isEqualTo("2025-2026");
        var card = years.get(0).get("actions").get(0);
        assertThat(card.get("title").asText()).isEqualTo("Journée d'orientation");
        assertThat(card.get("place").asText()).isEqualTo("Dafort");
        assertThat(card.get("photo").get("src").asText()).isNotBlank();
        assertThat(publicTitles("ar", 2025)).containsExactly("عنوان Journée d'orientation");
    }

    @Test
    void publicationRequiresFrenchDescriptionAndPhotoButNotArabic() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, draftInput("Sans arabe"));

        var response = publish(editor, id, currentVersion(editor, id));

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(fieldErrors(response))
                .containsEntry("description.fr", "À renseigner pour publier")
                .doesNotContainKey("title.ar")
                .containsEntry("photoId", "Choisissez une photo pour publier");
    }

    @Test
    void photoWithoutFrenchDescriptionBlocksPublication() {
        var editor = openSession("EDITOR").browser();
        var photo = actionPhoto(editor);
        var id = createId(editor, new InputData().title("T", "ع").photo(photo));

        var response = publish(editor, id, currentVersion(editor, id));

        assertThat(fieldErrors(response)).containsEntry("photoId", "Description française de la photo manquante");
    }

    @Test
    void savingAfterPublicationDoesNotChangeSite() {
        var editor = openSession("EDITOR").browser();
        var input = publishable("Avant");
        var id = createAndPublish(editor, input);

        var response = save(editor, id, input.title("Après", "بعد").version(currentVersion(editor, id)));

        expected(response, HttpStatus.OK);
        assertThat(json(response).get("status").asText()).isEqualTo("PUBLISHED_MODIFIED");
        assertThat(publicTitles("fr", 2025)).containsExactly("Avant");
    }

    @Test
    void figuresAndShortNoteAreBothShownAndArabicHidesUnlabelledFigure() {
        var editor = openSession("EDITOR").browser();
        createAndPublish(
                editor,
                publishable("Soutien au bac")
                        .result("11 / 34", "admis au bac", null)
                        .result("23", "candidats", "مترشحًا"));

        var fr = json(readPublic("fr")).get("years").get(0).get("actions").get(0);
        assertThat(fr.get("results")).hasSize(2);
        assertThat(fr.get("results").get(0).get("value").asText()).isEqualTo("11 / 34");
        assertThat(fr.get("shortNote").asText()).isEqualTo("Co-organisée");
        var ar = json(readPublic("ar")).get("years").get(0).get("actions").get(0);
        assertThat(ar.get("results")).hasSize(1);
        assertThat(ar.get("results").get(0).get("label").asText()).isEqualTo("مترشحًا");
    }

    @Test
    void withoutResultsShortNoteIsShown() {
        var editor = openSession("EDITOR").browser();
        createAndPublish(editor, publishable("Journée"));

        var card = json(readPublic("fr")).get("years").get(0).get("actions").get(0);
        assertThat(card.get("results")).isEmpty();
        assertThat(card.get("shortNote").asText()).isEqualTo("Co-organisée");
    }

    @Test
    void unpublishRemovesFromSiteAndKeepsContent() {
        var editor = openSession("EDITOR").browser();
        var id = createAndPublish(editor, publishable("Journée"));

        var response = unpublish(editor, id, currentVersion(editor, id));

        expected(response, HttpStatus.OK);
        assertThat(json(response).get("status").asText()).isEqualTo("DRAFT");
        assertThat(json(response).get("working").get("title").get("fr").asText())
                .isEqualTo("Journée");
        assertThat(json(readPublic("fr")).get("years")).isEmpty();
    }

    @Test
    void listShowsIncompleteArabicAndCompleteness() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, publishable("Journée").text("description", "Une description.", null));

        var item = json(list(editor)).get("actions").get(0);
        assertThat(item.get("arIncomplete").asBoolean()).isTrue();
        var admin = json(readAdmin(editor, id));
        assertThat(admin.get("completeness").get("filled").asInt()).isEqualTo(3);
        assertThat(admin.get("completeness").get("total").asInt()).isEqualTo(4);
        assertThat(admin.get("emptyArFields").get(0).asText()).isEqualTo("description");
    }

    @Test
    void unknownSchoolYearIsRefused() {
        var editor = openSession("EDITOR").browser();
        var response = create(editor, draftInput("T").schoolYear(2023));
        assertThat(fieldErrors(response)).containsEntry("schoolYear", "Année scolaire inconnue");
    }

    @Test
    void publicationWarnsAboutMissingArabicFields() {
        var editor = openSession("EDITOR").browser();
        var id = createId(
                editor,
                publishable("Journée")
                        .text("description", "Une description.", null)
                        .result("1 / 2", "admis", null));

        var response = publish(editor, id, currentVersion(editor, id));

        expected(response, HttpStatus.OK);
        var fields = new java.util.ArrayList<String>();
        json(response).get("warnings").forEach(w -> fields.add(w.get("field").asText()));
        assertThat(fields).containsExactly("description", "results[0].label");
    }

    @Test
    @DisplayName("US1-5 : arabe incomplet, l'action est publiée en français et absente du site arabe")
    void incompleteArabicIsPublishedInFrenchOnly() {
        var editor = openSession("EDITOR").browser();
        createAndPublish(editor, publishable("Sans titre arabe").title("Sans titre arabe", null));
        createAndPublish(editor, publishable("Sans description").text("description", "Une description.", null));
        createAndPublish(editor, publishable("Sans lieu").text("place", "Dafort", null));

        assertThat(publicTitles("fr", 2025)).containsExactly("Sans titre arabe", "Sans description", "Sans lieu");
        assertThat(publicTitles("ar", 2025)).containsExactly("عنوان Sans lieu");
    }

    @Test
    @DisplayName("US2-2 : trois chiffres au plus, chacun avec une valeur")
    void atMostThreeFiguresWithAValue() {
        var editor = openSession("EDITOR").browser();
        var three =
                draftInput("T").result("1", "a", null).result("85 %", "b", null).result("[57]", "c", null);
        expected(create(editor, three), HttpStatus.CREATED);
        assertThat(fieldErrors(create(editor, three.result("4", "d", null)))).containsEntry("results", "3 maximum");

        var invalid = draftInput("T")
                .result(null, "a", null)
                .result("beaucoup", "b", null)
                .result("1".repeat(16), "c", null);
        assertThat(fieldErrors(create(editor, invalid)))
                .containsEntry("results[0].value", "Indiquez un chiffre")
                .containsEntry("results[1].value", "Indiquez un chiffre")
                .containsEntry("results[2].value", "15 caractères au plus");
    }
}
