package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US3, FR-005, SC-002 : l'aperçu de partage du backoffice et la page publique donnent la même image et le même titre. */
class NewsShareTests extends NewsIntegrationTest {

    @Test
    void sharePreviewMatchesThePublicPage() {
        var editor = openSession("EDITOR").browser();
        var cover = newsCover(editor);
        var id = createAndPublish(editor, publishable("Les cours de vacances").cover(cover));

        var preview = editor.get("/api/admin/news/" + id + "/share-preview?lang=fr");
        expected(preview, HttpStatus.OK);
        var page = json(publicPage("les-cours-de-vacances", "fr"));

        var image = json(preview).get("image");
        assertThat(image.get("width").asInt()).isEqualTo(1200);
        assertThat(image.get("height").asInt()).isBetween(629, 631);
        assertThat(image.get("url").asText()).startsWith("http").endsWith(".og.jpg");
        assertThat(page.get("shareImage").get("url").asText())
                .isEqualTo(image.get("url").asText());
        assertThat(json(preview).get("title").asText())
                .isEqualTo(page.get("title").asText());
        assertThat(json(preview).get("description").asText())
                .isEqualTo(page.get("summary").asText());
        assertThat(json(preview).get("url").asText()).endsWith("/fr/actualites/les-cours-de-vacances");
    }

    @Test
    void newsWithoutCoverHasNoShareImage() {
        var editor = openSession("EDITOR").browser();
        var id = createAndPublish(editor, publishable("Sans image"));

        assertThat(json(editor.get("/api/admin/news/" + id + "/share-preview?lang=fr"))
                        .get("image")
                        .isNull())
                .isTrue();
        assertThat(json(publicPage("sans-image", "fr")).get("shareImage").isNull())
                .isTrue();
    }

    @Test
    void coverFromAnotherSlotIsRefused() {
        var editor = openSession("EDITOR").browser();
        var portrait = uploadPhoto(
                editor,
                mr.cjd.site.media.ImageFactory.jpeg(mr.cjd.site.media.ImageFactory.realisticPhoto(800, 800)),
                "PORTRAIT");
        var response = create(editor, publishable("Journée").cover(idDe(portrait)));
        expected(response, HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(fieldErrors(response)).containsKey("coverId");
    }
}
