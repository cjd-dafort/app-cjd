package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** SPEC 003.1 US3 : le site affiche l'image 16:9 de l'action mise en avant, l’image 12:7 des autres. */
class ActionDisplayFeaturedPhotoTests extends ActionIntegrationTest {

    @Test
    @DisplayName("L'action mise en avant porte son image 16:9, les autres leur image 12:7, en FR et en AR")
    void featuredActionCarriesWideImage() {
        var editor = openSession("EDITOR").browser();
        createAndPublish(editor, publishable("Ordinaire"));
        createAndPublish(editor, publishable("En avant").featured(true));

        for (var language : new String[] {"fr", "ar"}) {
            var cards = cardsByTitle(language);
            var featured = cards.get(language.equals("fr") ? "En avant" : "عنوان En avant")
                    .get("photo");
            var ordinary = cards.get(language.equals("fr") ? "Ordinaire" : "عنوان Ordinaire")
                    .get("photo");
            assertThat(featured.get("src").asText()).as(language).containsPattern("-r1-f\\d+\\.jpg$");
            assertRatio(featured, 16, 9);
            assertThat(ordinary.get("src").asText()).as(language).doesNotContainPattern("-f\\d+\\.jpg$");
            assertRatio(ordinary, 12, 7);
        }
    }

    private Map<String, JsonNode> cardsByTitle(String language) {
        var cards = new HashMap<String, JsonNode>();
        for (var year : json(readPublic(language)).get("years")) {
            year.get("actions").forEach(a -> cards.put(a.get("title").asText(), a));
        }
        return cards;
    }

    private static void assertRatio(JsonNode image, int w, int h) {
        double width = image.get("width").asInt();
        double height = image.get("height").asInt();
        assertThat(Math.abs(height - width * h / w)).isLessThanOrEqualTo(1.0);
    }
}
