package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US1, FR-001, FR-002, FR-006 et cas limites : rédiger, publier, afficher, dépublier. */
class NewsPublicationTests extends NewsIntegrationTest {

    @Test
    void publishedNewsAppearsFirstOnTheSiteAndHasItsOwnPage() {
        var editor = openSession("EDITOR").browser();
        createAndPublish(editor, publishable("Journée d'orientation").displayDate("2026-07-05"));
        var id = createAndPublish(editor, publishable("Les cours de vacances ont démarré"));

        assertThat(publicTitles("fr")).first().isEqualTo("Les cours de vacances ont démarré");
        assertThat(slugOf(editor, id)).isEqualTo("les-cours-de-vacances-ont-demarre");
        var page = publicPage("les-cours-de-vacances-ont-demarre", "fr");
        expected(page, HttpStatus.OK);
        assertThat(json(page).get("bodyHtml").asText()).isEqualTo("<p>Texte <strong>important</strong>.</p>\n");
        assertThat(json(page).get("others")).hasSize(1);
        expected(publicPage("les-cours-de-vacances-ont-demarre", "ar"), HttpStatus.OK);
    }

    @Test
    void homePageShowsTheThreeLatestAndNothingWithoutPublishedNews() {
        var editor = openSession("EDITOR").browser();
        assertThat(publicTitles("fr")).isEmpty();
        createId(editor, publishable("Brouillon seul"));
        assertThat(publicTitles("fr")).isEmpty();

        for (int day = 1; day <= 4; day++) {
            createAndPublish(editor, publishable("Actualité " + day).displayDate("2026-09-0" + day));
        }

        assertThat(publicTitles("fr")).containsExactly("Actualité 4", "Actualité 3", "Actualité 2");
    }

    @Test
    void publishRequiresFrenchSummaryTextAndDate() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, draftInput("Rentrée").displayDate(null));

        var response = publish(editor, id);

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(fieldErrors(response)).containsKeys("displayDate", "summary.fr", "body.fr", "coverId");
        assertThat(publicTitles("fr")).isEmpty();
    }

    @Test
    void publishRequiresAPhotoButSavingDoesNot() {
        var editor = openSession("EDITOR").browser();
        var id = createId(
                editor,
                new NewsData()
                        .title("Sans photo", null)
                        .text("summary", "Résumé.", null)
                        .text("body", "Texte.", null));

        var response = publish(editor, id);

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(fieldErrors(response))
                .containsOnlyKeys("coverId")
                .containsValue("La photo est obligatoire pour publier");
        assertThat(publicTitles("fr")).isEmpty();
    }

    @Test
    void titleAndSummaryLengthsAreBounded() {
        var editor = openSession("EDITOR").browser();

        var response = create(
                editor, new NewsData().title("t".repeat(101), null).text("summary", "s".repeat(201), "م".repeat(201)));

        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(fieldErrors(response)).containsKeys("title.fr", "summary.fr", "summary.ar");
    }

    @Test
    void frenchTitleIsRequiredToSave() {
        var editor = openSession("EDITOR").browser();
        var response = create(editor, new NewsData().title(null, "عنوان"));
        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(fieldErrors(response)).containsKey("title.fr");
    }

    @Test
    void slugIsUniqueAndFrozenAfterFirstPublication() {
        var editor = openSession("EDITOR").browser();
        var first = createAndPublish(editor, publishable("Rentrée 2026"));
        var second = createId(editor, publishable("Rentrée 2026"));
        assertThat(slugOf(editor, second)).isEqualTo("rentree-2026-2");

        save(editor, second, publishable("Rentrée scolaire").version(currentVersion(editor, second)));
        assertThat(slugOf(editor, second)).isEqualTo("rentree-scolaire");

        save(editor, first, publishable("Nouveau titre").version(currentVersion(editor, first)));
        assertThat(slugOf(editor, first)).isEqualTo("rentree-2026");
        assertThat(json(readAdmin(editor, first)).get("slugLocked").asBoolean()).isTrue();
    }

    @Test
    void unpublishedNewsPageReturns404AndLeavesTheList() {
        var editor = openSession("EDITOR").browser();
        var id = createAndPublish(editor, publishable("Journée"));

        expected(action(editor, id, "unpublish", currentVersion(editor, id)), HttpStatus.OK);

        expected(publicPage("journee", "fr"), HttpStatus.NOT_FOUND);
        assertThat(publicTitles("fr")).isEmpty();
        assertThat(status(editor, id)).isEqualTo("DRAFT");
        expected(publicPage("inconnue", "fr"), HttpStatus.NOT_FOUND);
    }

    @Test
    void newsWithIncompleteArabicIsHiddenOnTheArabicSiteAndFlagged() {
        var editor = openSession("EDITOR").browser();
        var id = createAndPublish(editor, publishable("Sans arabe").text("body", "Texte.", null));

        assertThat(publicTitles("fr")).containsExactly("Sans arabe");
        assertThat(publicTitles("ar")).isEmpty();
        expected(publicPage("sans-arabe", "ar"), HttpStatus.NOT_FOUND);
        assertThat(json(readAdmin(editor, id)).get("emptyArFields").toString()).contains("body");
        assertThat(json(publicPage("sans-arabe", "fr")).get("hasArabic").asBoolean())
                .isFalse();
    }

    @Test
    void onlyDraftsCanBeDeleted() {
        var editor = openSession("EDITOR").browser();
        var draft = createId(editor, draftInput("À supprimer"));
        var online = createAndPublish(editor, publishable("En ligne"));

        expected(editor.call("DELETE", "/api/admin/news/" + online, ""), HttpStatus.CONFLICT);
        expected(editor.call("DELETE", "/api/admin/news/" + draft, ""), HttpStatus.NO_CONTENT);
        expected(readAdmin(editor, draft), HttpStatus.NOT_FOUND);
    }

    @Test
    void staleVersionIsRefused() {
        var editor = openSession("EDITOR").browser();
        var id = createId(editor, publishable("Journée"));
        int version = currentVersion(editor, id);
        expected(save(editor, id, publishable("Journée 2").version(version)), HttpStatus.OK);

        expected(save(editor, id, publishable("Journée 3").version(version)), HttpStatus.CONFLICT);
    }

    @Test
    void markdownPreviewMatchesTheSiteRendering() {
        var editor = openSession("EDITOR").browser();
        var response = editor.post("/api/admin/news/preview-body", "{\"markdown\":\"**a** <b>x</b>\"}");
        expected(response, HttpStatus.OK);
        assertThat(json(response).get("html").asText())
                .contains("<strong>a</strong>")
                .contains("&lt;b&gt;");
    }
}
