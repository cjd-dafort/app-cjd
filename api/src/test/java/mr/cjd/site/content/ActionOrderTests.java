package mr.cjd.site.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** US2, FR-008, FR-009 : ordre réglé directement et mise en avant unique par année. */
class ActionOrderTests extends ActionIntegrationTest {

    private String order(int year, List<UUID> ids) {
        var quoted = ids.stream().map(id -> "\"" + id + "\"").toList();
        return "{\"schoolYear\":" + year + ",\"ids\":[" + String.join(",", quoted) + "]}";
    }

    @Test
    void reorderingAppliesToSiteWithoutChangingVersion() {
        var editor = openSession("EDITOR").browser();
        var a = createAndPublish(editor, publishable("A"));
        var b = createAndPublish(editor, publishable("B"));
        var c = createAndPublish(editor, publishable("C"));
        assertThat(publicTitles("fr", 2025)).containsExactly("A", "B", "C");
        var versionA = currentVersion(editor, a);

        expected(editor.put("/api/admin/actions/order", order(2025, List.of(c, a, b))), HttpStatus.NO_CONTENT);

        assertThat(publicTitles("fr", 2025)).containsExactly("C", "A", "B");
        assertThat(currentVersion(editor, a)).isEqualTo(versionA);
        assertThat(auditLogLabels("action.reordered")).containsExactly("Actions 2025-2026 : ordre modifié");
    }

    @Test
    void staleListIsRefused() {
        var editor = openSession("EDITOR").browser();
        var a = createAndPublish(editor, publishable("A"));
        createAndPublish(editor, publishable("B"));

        expected(editor.put("/api/admin/actions/order", order(2025, List.of(a))), HttpStatus.CONFLICT);
    }

    @Test
    void featuredActionComesFirstAndIsUniquePerYear() {
        var editor = openSession("EDITOR").browser();
        createAndPublish(editor, publishable("A"));
        var b = createAndPublish(editor, publishable("B").featured(true));
        assertThat(publicTitles("fr", 2025)).containsExactly("B", "A");

        var c = createId(editor, publishable("C").featured(true));
        var response = publish(editor, c, currentVersion(editor, c));

        expected(response, HttpStatus.OK);
        assertThat(json(response).get("unfeatured").get(0).asText()).isEqualTo("B");
        assertThat(publicTitles("fr", 2025)).containsExactly("C", "A", "B");
        assertThat(json(readAdmin(editor, b)).get("working").get("featured").asBoolean())
                .isFalse();
    }

    @Test
    void yearsAreListedMostRecentFirst() {
        var editor = openSession("EDITOR").browser();
        createAndPublish(editor, publishable("Ancienne").schoolYear(2024).date("2025-03-01"));
        createAndPublish(editor, publishable("Récente").schoolYear(2025));

        var years = json(readPublic("fr")).get("years");
        assertThat(years.get(0).get("schoolYear").asInt()).isEqualTo(2025);
        assertThat(years.get(1).get("schoolYear").asInt()).isEqualTo(2024);
    }
}
