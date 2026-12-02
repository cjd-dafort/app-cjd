package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-009 et edge case : catégories modifiables par l'administrateur ; une catégorie utilisée se désactive seulement. */
class CategoryTests extends CashBookIntegrationTest {

    @Test
    void initialCategoriesAreThoseOfTheClarifications() {
        var treasurer = openSession("TREASURER").browser();
        var list = json(treasurer.get(BASE + "/categories"));
        assertThat(list).hasSize(5);
        var due = json(treasurer.get(BASE + "/categories")).findValues("nameFr");
        assertThat(due.stream().map(n -> n.asString())).contains("Don", "Cotisation", "Subvention", "Autre");
        for (var category : list) {
            if (category.get("nameFr").asString().equals("Cotisation")) {
                assertThat(category.get("selectable").asBoolean()).isFalse();
            }
        }
    }

    @Test
    void adminManagesCategories() {
        var admin = openSession("ADMIN").browser();
        var created = json(expected(
                admin.post(
                        BASE + "/categories",
                        body(Map.of("nameFr", "Transport", "nameAr", "نقل", "direction", "EXPENSE"))),
                HttpStatus.CREATED));
        var id = created.get("id").asString();
        expected(
                admin.post(
                        BASE + "/categories",
                        body(Map.of("nameFr", "transport", "nameAr", "x", "direction", "EXPENSE"))),
                HttpStatus.CONFLICT);
        var renamed =
                json(expected(admin.patch(BASE + "/categories/" + id, "{\"nameFr\":\"Transports\"}"), HttpStatus.OK));
        assertThat(renamed.get("nameFr").asString()).isEqualTo("Transports");
        expected(admin.call("DELETE", BASE + "/categories/" + id, ""), HttpStatus.NO_CONTENT);
    }

    @Test
    void usedCategoryIsDeactivatedNotDeleted() {
        var admin = openSession("ADMIN").browser();
        var cash = account(admin, "Espèces", "CASH", 0);
        record(admin, income(cash, 100, "Don"));

        expected(admin.call("DELETE", BASE + "/categories/" + DONATION, ""), HttpStatus.CONFLICT);
        expected(admin.patch(BASE + "/categories/" + DONATION, "{\"active\":false}"), HttpStatus.OK);
        expected(admin.post(BASE + "/transactions", body(income(cash, 100, "Don 2"))), HttpStatus.BAD_REQUEST);
        expected(admin.call("DELETE", BASE + "/categories/" + DUE, ""), HttpStatus.CONFLICT);
        // « Cotisation » appartient aux cotisations (SPEC 014) : ni renommée ni désactivée ici.
        expected(admin.patch(BASE + "/categories/" + DUE, "{\"active\":false}"), HttpStatus.CONFLICT);
        expected(admin.patch(BASE + "/categories/" + DUE, "{\"nameFr\":\"Adhésion\"}"), HttpStatus.CONFLICT);
    }
}
