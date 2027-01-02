package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** FR-009 et edge case : catégories modifiables par l'administrateur ; une catégorie utilisée se désactive seulement. */
class CategoryTests extends CashBookIntegrationTest {

    @Test
    void initialCategoriesAreThoseOfTheClarifications() {
        var treasurer = openSession("TREASURER").browser();
        var list = json(treasurer.get(BASE + "/categories"));
        // 11 de la SPEC 013, plus les deux « Écart de caisse » de la SPEC 013.3 (recette et dépense) et « Adhésion »
        // de la SPEC 038.
        assertThat(list).hasSize(14);
        var due = json(treasurer.get(BASE + "/categories")).findValues("nameFr");
        assertThat(due.stream().map(n -> n.asString()))
                .contains("Don", "Cotisation", "Adhésion", "Subvention", "Autre");
        for (var category : list) {
            if (List.of("Cotisation", "Écart de caisse")
                    .contains(category.get("nameFr").asString())) {
                assertThat(category.get("selectable").asBoolean()).isFalse();
            }
        }
    }

    /** Clarification du 2026-12-04 (FR-009, V013_3) : catégories de dépenses de la maquette dès l'installation. */
    @Test
    void initialExpenseCategoriesExist() {
        var treasurer = openSession("TREASURER").browser();
        var expenses = new java.util.ArrayList<String>();
        for (var category : json(treasurer.get(BASE + "/categories"))) {
            if (category.get("direction").asString().equals("EXPENSE")) {
                expenses.add(category.get("nameFr").asString());
                assertThat(category.get("nameAr").asString()).isNotBlank();
                assertThat(category.get("active").asBoolean()).isTrue();
            }
        }
        assertThat(expenses)
                .containsExactlyInAnyOrder(
                        "Cours et fournitures",
                        "Transport",
                        "Restauration",
                        "Communication",
                        "Frais financiers",
                        "Fonctionnement",
                        "Écart de caisse",
                        "Autre");

        // Toujours renommables et désactivables par un administrateur.
        var admin = openSession("ADMIN").browser();
        var transport = "00000000-0000-7013-8000-000000000007";
        expected(admin.patch(BASE + "/categories/" + transport, "{\"nameFr\":\"Déplacements\"}"), HttpStatus.OK);
        expected(admin.patch(BASE + "/categories/" + transport, "{\"active\":false}"), HttpStatus.OK);
        // Nom d'origine rendu : la remise à zéro entre tests ne restaure que l'état actif.
        expected(admin.patch(BASE + "/categories/" + transport, "{\"nameFr\":\"Transport\"}"), HttpStatus.OK);
    }

    @Test
    void adminManagesCategories() {
        var admin = openSession("ADMIN").browser();
        var created = json(expected(
                admin.post(
                        BASE + "/categories",
                        body(Map.of("nameFr", "Matériel sportif", "nameAr", "معدات رياضية", "direction", "EXPENSE"))),
                HttpStatus.CREATED));
        var id = created.get("id").asString();
        expected(
                admin.post(
                        BASE + "/categories",
                        body(Map.of("nameFr", "matériel sportif", "nameAr", "x", "direction", "EXPENSE"))),
                HttpStatus.CONFLICT);
        var renamed = json(
                expected(admin.patch(BASE + "/categories/" + id, "{\"nameFr\":\"Matériel de sport\"}"), HttpStatus.OK));
        assertThat(renamed.get("nameFr").asString()).isEqualTo("Matériel de sport");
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

    @Test
    void journalCitesOldAndNewNames() {
        var admin = openSession("ADMIN").browser();
        var id = json(expected(
                        admin.post(
                                BASE + "/categories",
                                body(Map.of("nameFr", "Sorties", "nameAr", "رحلات", "direction", "EXPENSE"))),
                        HttpStatus.CREATED))
                .get("id")
                .asString();
        expected(admin.patch(BASE + "/categories/" + id, "{\"nameFr\":\"Voyages\",\"active\":false}"), HttpStatus.OK);
        expected(admin.patch(BASE + "/categories/" + id, "{\"nameAr\":\"النقل\"}"), HttpStatus.OK);

        assertThat(journal("cash.category.updated"))
                .containsExactly(
                        "Voyages | nom : Sorties → Voyages ; statut : active → désactivée",
                        "Voyages | nom arabe : رحلات → النقل");
    }
}
