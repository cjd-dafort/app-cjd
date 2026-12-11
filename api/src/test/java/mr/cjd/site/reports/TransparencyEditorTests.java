package mr.cjd.site.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/** US6.1 à US6.3 : brouillon pré-rempli, groupes, textes, validation, droits (R-06, R-07). */
class TransparencyEditorTests extends ReportsIntegrationTest {

    private static final UUID MEALS = UUID.fromString("00000000-0000-7013-8000-000000000008");
    private static final UUID RUNNING = UUID.fromString("00000000-0000-7013-8000-000000000011");

    @Test
    void draftIsCreatedOnFirstReadAndPrefilledFromMockup() {
        var admin = openSession("ADMIN").browser();
        int year = currentYear().start();
        var editor = editor(admin, year);
        var draft = editor.get("draft");
        var labels = new ArrayList<String>();
        draft.get("expenseGroups").forEach(g -> labels.add(g.get("labelFr").asString()));
        assertThat(labels)
                .containsExactly(
                        "Cours et fournitures",
                        "Transport des enseignants et des élèves",
                        "Repas pendant les sessions",
                        "Fonctionnement, communication et frais");
        assertThat(draft.get("expenseGroups").get(0).get("labelAr").asString()).isEmpty();
        assertThat(draft.get("directCategoryIds")).hasSize(3);
        assertThat(draft.get("texts").get("fr").get("intro").asString()).contains("{exercice}");
        assertThat(draft.get("texts").get("ar").get("intro").asString()).isEmpty();
        assertThat(editor.get("missing").toString()).contains("Texte arabe : introduction", "Intitulé arabe du groupe");
        assertThat(editor.get("nameWarning").asBoolean()).isTrue();
        assertThat(editor.get("status").get("status").asString()).isEqualTo("DRAFT");
        assertThat(editor.get("categories").size()).isGreaterThanOrEqualTo(7);
        assertThat(jdbc.queryForObject("select count(*) from transparency_report", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void ungroupedCategoryJoinsLastGroupAndIsListed() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        incomeOn(admin, cash, day(1), 50_000, DONATION);
        expenseOn(admin, cash, day(2), 9_000, COURSES);
        expenseOn(admin, cash, day(3), 4_000, MEALS);
        int year = currentYear().start();
        // Les repas sortent de leur groupe : ils rejoignent le dernier groupe au calcul.
        expected(
                saveDraft(admin, year, d -> {
                    var groups = (ArrayNode) d.get("expenseGroups");
                    groups.remove(2);
                }),
                HttpStatus.OK);
        var editor = editor(admin, year);
        assertThat(editor.get("unassignedCategories").toString()).contains("Restauration");
        var parts = editor.get("computed").get("expenses").get("parts");
        assertThat(parts.get(0).get("labelFr").asString()).isEqualTo("Cours et fournitures");
        assertThat(parts.get(1).get("labelFr").asString()).isEqualTo("Fonctionnement, communication et frais");
        assertThat(parts.get(1).get("amount").asLong()).isEqualTo(4_000);
        assertThat(editor.get("computed").get("expenses").get("total").asLong()).isEqualTo(13_000);
    }

    @Test
    void nextDraftReusesPreviousSettings() {
        var admin = openSession("ADMIN").browser();
        int previous = currentYear().start() - 1;
        expected(
                saveDraft(
                        admin,
                        previous,
                        d -> ((ObjectNode) d.get("expenseGroups").get(0)).put("labelFr", "Cours")),
                HttpStatus.OK);
        var draft = editor(admin, currentYear().start()).get("draft");
        assertThat(draft.get("expenseGroups").get(0).get("labelFr").asString()).isEqualTo("Cours");
        assertThat(draft.get("version").asInt()).isZero();
    }

    @Test
    void validationAndVersion() {
        var admin = openSession("ADMIN").browser();
        int year = currentYear().start();
        expected(saveDraft(admin, year, d -> ((ArrayNode) d.get("expenseGroups")).removeAll()), HttpStatus.BAD_REQUEST);
        expected(
                saveDraft(admin, year, d -> {
                    var groups = (ArrayNode) d.get("expenseGroups");
                    for (int i = 0; i < 5; i++) {
                        groups.add(groups.get(0).deepCopy());
                    }
                }),
                HttpStatus.BAD_REQUEST);
        // Même catégorie dans deux groupes.
        expected(
                saveDraft(
                        admin,
                        year,
                        d -> ((ArrayNode) d.get("expenseGroups").get(1).get("categoryIds")).add(COURSES.toString())),
                HttpStatus.BAD_REQUEST);
        expected(
                saveDraft(
                        admin, year, d -> ((ObjectNode) d.get("expenseGroups").get(0)).put("labelFr", "x".repeat(81))),
                HttpStatus.BAD_REQUEST);
        expected(
                saveDraft(admin, year, d -> ((ObjectNode) d.get("texts").get("fr")).put("intro", "x".repeat(401))),
                HttpStatus.BAD_REQUEST);
        expected(
                saveDraft(admin, year, d -> ((ArrayNode) d.get("directCategoryIds")).add(RUNNING.toString())),
                HttpStatus.OK);
        // Version périmée.
        expected(saveDraft(admin, year, d -> d.put("version", 0)), HttpStatus.CONFLICT);
        assertThat(auditActions()).contains("transparency.saved");
    }

    @Test
    void treasurerReadsButCannotWrite() {
        var treasurer = treasurer();
        int year = currentYear().start();
        var draft = editor(treasurer, year).get("draft");
        expected(treasurer.put(TRANSPARENCY + "/" + year, draft.toString()), HttpStatus.FORBIDDEN);
        expected(treasurer.post(TRANSPARENCY + "/" + year + "/publish", "{\"version\":0}"), HttpStatus.FORBIDDEN);
        expected(treasurer.post(TRANSPARENCY + "/" + year + "/preview", "{}"), HttpStatus.FORBIDDEN);
    }
}
