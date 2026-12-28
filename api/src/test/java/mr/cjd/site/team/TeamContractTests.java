package mr.cjd.site.team;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import org.junit.jupiter.api.Test;

/** Forme des réponses de contracts/team-api.yaml. */
class TeamContractTests extends TeamIntegrationTest {

    private static java.util.List<String> fields(tools.jackson.databind.JsonNode node) {
        var names = new ArrayList<String>();
        node.propertyNames().forEach(names::add);
        return names;
    }

    @Test
    void memberAndPartnerAdminShapes() {
        var editor = openSession("EDITOR").browser();
        var member = addMember(editor, "A", "R", null);
        addPartner(editor, "P", null);

        assertThat(fields(json(editor.get("/api/admin/board-members/" + member))))
                .containsExactlyInAnyOrder(
                        "id",
                        "version",
                        "name",
                        "role",
                        "portraitId",
                        "portraitSrc",
                        "status",
                        "position",
                        "updatedBy",
                        "updatedAt",
                        "registryLink",
                        "termYears");
        assertThat(fields(json(editor.get("/api/admin/partners")).get(0)))
                .containsExactlyInAnyOrder(
                        "id",
                        "version",
                        "name",
                        "logoId",
                        "logoSrc",
                        "link",
                        "visible",
                        "position",
                        "updatedBy",
                        "updatedAt",
                        "funding");
        assertThat(fields(json(editor.get("/api/admin/audiences")).get(0)))
                .containsExactlyInAnyOrder(
                        "key", "version", "title", "text", "missingArabicFields", "updatedBy", "updatedAt");
    }

    @Test
    void publicShapes() {
        var editor = openSession("EDITOR").browser();
        addMember(editor, "A", "R", null);
        addPartner(editor, "P", null);

        assertThat(fields(json(browser().get("/api/public/team?lang=fr")).get(0)))
                .containsExactlyInAnyOrder("id", "name", "role", "portrait");
        assertThat(fields(json(browser().get("/api/public/partners")).get(0)))
                .containsExactlyInAnyOrder("id", "name", "logo", "link");
        assertThat(fields(json(browser().get("/api/public/audiences?lang=fr")).get(0)))
                .containsExactlyInAnyOrder("key", "title", "text");
    }
}
