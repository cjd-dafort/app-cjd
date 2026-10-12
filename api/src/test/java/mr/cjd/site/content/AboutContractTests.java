package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** Forme des réponses de contracts/about-api.yaml. */
class AboutContractTests extends AboutIntegrationTest {

    private static List<String> fields(JsonNode node) {
        var names = new ArrayList<String>();
        node.propertyNames().forEach(names::add);
        return names;
    }

    @Test
    void adminShape() {
        var admin = openSession("ADMIN").browser();
        save(admin, filledInput());

        var body = json(admin.get("/api/admin/about"));

        assertThat(fields(body))
                .containsExactlyInAnyOrder(
                        "version",
                        "title",
                        "presentation",
                        "vision",
                        "actionArea",
                        "missions",
                        "missingArabicFields",
                        "updatedBy",
                        "updatedAt");
        assertThat(fields(body.get("title"))).containsExactly("fr", "ar");
        assertThat(fields(body.get("missions").get(0))).containsExactly("label");
    }

    @Test
    void publicShape() {
        assertThat(fields(publicAbout("fr")))
                .containsExactlyInAnyOrder("title", "presentation", "vision", "actionArea", "missions");
    }
}
