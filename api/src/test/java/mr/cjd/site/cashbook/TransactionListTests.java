package mr.cjd.site.cashbook;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import mr.cjd.site.auth.TestHttpClient;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.JsonNode;

/** SPEC 011.2, US1 : recherche, onglets, tri et pagination de la liste de la caisse (FR-003, FR-004). */
class TransactionListTests extends CashBookIntegrationTest {

    private static final String LIST = BASE + "/transactions";

    private static JsonNode list(TestHttpClient browser, String query) {
        return json(expected(browser.get(LIST + query), HttpStatus.OK));
    }

    private static List<String> search(TestHttpClient browser, String text) {
        return labels(list(browser, "?q=" + URLEncoder.encode(text, StandardCharsets.UTF_8)));
    }

    @Test
    @DisplayName("Recherche sans accents ni majuscules : libellé, tiers, catégorie et compte")
    void searchIgnoresAccentsAndCase() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Espèces du siège", "CASH", 10000);
        var bank = account(treasurer, "Banque", "BANK", 0);
        record(treasurer, income(bank, 2000, "Don de l'école"));
        record(treasurer, expense(cash, 500, "Cahiers", receipt(treasurer)));
        record(treasurer, transfer(cash, bank, 1000));

        assertThat(search(treasurer, "ECOLE")).containsExactly("Don de l'école");
        assertThat(search(treasurer, "l'éco")).containsExactly("Don de l'école");
        assertThat(search(treasurer, "librairie")).containsExactly("Cahiers");
        assertThat(search(treasurer, "especes SIEGE")).containsExactlyInAnyOrder("Cahiers", "Dépôt à la banque");
        assertThat(search(treasurer, "cahiers siege")).containsExactly("Cahiers");
        var category = jdbc.queryForObject("select name_fr from cash_category where id = ?", String.class, DONATION);
        assertThat(search(treasurer, category.toUpperCase())).contains("Don de l'école");
        assertThat(search(treasurer, "introuvable")).isEmpty();
        assertThat(search(treasurer, "   ")).hasSize(3);
    }

    @Test
    @DisplayName("« % », « _ » et « \\ » sont cherchés tels quels")
    void wildcardsAreLiteral() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Coffre", "CASH", 0);
        record(treasurer, income(cash, 100, "Remise 50% reçue"));
        record(treasurer, income(cash, 100, "Lot a_b"));
        record(treasurer, income(cash, 100, "Lot axb"));

        assertThat(search(treasurer, "%")).containsExactly("Remise 50% reçue");
        assertThat(search(treasurer, "a_b")).containsExactly("Lot a_b");
        assertThat(search(treasurer, "\\")).isEmpty();
    }

    @Test
    @DisplayName("Tri par chaque colonne, dans les deux sens")
    void sortsByEachColumn() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Armoire", "CASH", 10000);
        var bank = account(treasurer, "banque", "BANK", 0);
        var today = LocalDate.now();
        record(
                treasurer,
                with(income(bank, 300, "élan"), "date", today.minusDays(3).toString()));
        record(
                treasurer,
                with(
                        expense(cash, 900, "Zèbre", receipt(treasurer)),
                        "date",
                        today.minusDays(2).toString()));
        record(
                treasurer,
                with(
                        with(income(cash, 100, "Fête"), "categoryId", OTHER_INCOME),
                        "date",
                        today.minusDays(1).toString()));

        assertThat(labels(list(treasurer, "?sort=LABEL,asc"))).containsExactly("élan", "Fête", "Zèbre");
        // Montant signé : la dépense de 900 est la plus petite valeur.
        assertThat(labels(list(treasurer, "?sort=AMOUNT,asc"))).containsExactly("Zèbre", "Fête", "élan");
        assertThat(labels(list(treasurer, "?sort=DATE,asc"))).containsExactly("élan", "Zèbre", "Fête");
        assertThat(labels(list(treasurer, "?sort=ACCOUNT,asc")).getLast()).isEqualTo("élan");
        assertThat(labels(list(treasurer, "?sort=STATUS,asc")).getFirst()).isEqualTo("Zèbre");
        assertThat(labels(list(treasurer, ""))).containsExactly("Fête", "Zèbre", "élan");
        for (var column : List.of("LABEL", "AMOUNT", "DATE")) {
            var up = new ArrayList<>(labels(list(treasurer, "?sort=" + column + ",asc")));
            Collections.reverse(up);
            assertThat(labels(list(treasurer, "?sort=" + column + ",desc")))
                    .as(column)
                    .isEqualTo(up);
        }
        var categories = list(treasurer, "?sort=CATEGORY,desc").get("items");
        var ascending = list(treasurer, "?sort=CATEGORY,asc").get("items");
        assertThat(categories.get(0).get("categoryName").asString())
                .isEqualTo(ascending.get(2).get("categoryName").asString());
    }

    @Test
    @DisplayName("Valeurs égales : aucune ligne répétée ni omise d'une page à l'autre")
    void equalValuesAreNeverRepeatedNorSkipped() {
        var treasurer = openSession("TREASURER");
        var cash = account(treasurer.browser(), "Coffre", "CASH", 0);
        manyIncomes(cash, treasurer.id(), 60);
        for (var sort : List.of("STATUS,asc", "CATEGORY,desc", "ACCOUNT,asc", "AMOUNT,desc", "DATE,desc")) {
            var seen = new ArrayList<String>();
            for (int page = 0; page < 6; page++) {
                seen.addAll(labels(list(treasurer.browser(), "?size=10&page=" + page + "&sort=" + sort)));
            }
            assertThat(seen).as(sort).hasSize(60).doesNotHaveDuplicates();
        }
    }

    @Test
    @DisplayName("Nombres des onglets : filtres et recherche compris, sans l'onglet choisi")
    void tabsAreCountedWithoutTheTab() {
        var treasurer = openSession("TREASURER").browser();
        var cash = account(treasurer, "Coffre", "CASH", 10000);
        var bank = account(treasurer, "Banque", "BANK", 0);
        record(treasurer, income(cash, 2000, "Don un"));
        record(treasurer, income(bank, 3000, "Don deux"));
        record(treasurer, expense(cash, 500, "Taxi", receipt(treasurer)));
        record(treasurer, transfer(cash, bank, 1000));

        var page = list(treasurer, "?tab=EXPENSE");
        assertThat(labels(page)).containsExactly("Taxi");
        assertThat(page.get("total").asInt()).isEqualTo(1);
        assertThat(page.get("incomeTotal").asLong()).isEqualTo(5000); // les totaux ne suivent pas l'onglet
        var tabs = page.get("tabs");
        assertThat(tabs.get("ALL").asInt()).isEqualTo(4);
        assertThat(tabs.get("PENDING").asInt()).isEqualTo(1);
        assertThat(tabs.get("INCOME").asInt()).isEqualTo(2);
        assertThat(tabs.get("EXPENSE").asInt()).isEqualTo(1);
        assertThat(tabs.get("TRANSFER").asInt()).isEqualTo(1);

        var filtered = list(treasurer, "?tab=TRANSFER&q=don&accountId=" + cash);
        assertThat(filtered.get("total").asInt()).isZero();
        assertThat(filtered.get("tabs").get("ALL").asInt()).isEqualTo(1);
        assertThat(filtered.get("tabs").get("INCOME").asInt()).isEqualTo(1);
    }

    @Test
    @DisplayName("Page trop grande : la dernière page existante")
    void pageBeyondTheEndIsTheLastOne() {
        var treasurer = openSession("TREASURER");
        var cash = account(treasurer.browser(), "Coffre", "CASH", 0);
        assertThat(list(treasurer.browser(), "?page=4&size=10").get("page").asInt())
                .isZero();
        manyIncomes(cash, treasurer.id(), 12);

        var page = list(treasurer.browser(), "?page=9&size=10");
        assertThat(page.get("page").asInt()).isEqualTo(1);
        assertThat(page.get("items")).hasSize(2);
    }

    @Test
    @DisplayName("Colonne ou sens inconnu, recherche trop longue : 400")
    void invalidParametersAreRefused() {
        var treasurer = openSession("TREASURER").browser();
        for (var query :
                List.of("?sort=NOPE,asc", "?sort=DATE,up", "?sort=DATE", "?tab=NOPE", "?q=" + "a".repeat(101))) {
            assertThat(treasurer.get(LIST + query).status()).as(query).isEqualTo(400);
        }
        expected(treasurer.get(LIST + "?q=" + "a".repeat(100)), HttpStatus.OK);
        expected(treasurer.get(LIST + "/ids?q=" + "a".repeat(101)), HttpStatus.BAD_REQUEST);
    }

    @Test
    @DisplayName("Identifiants de tout le résultat filtré, 10 000 au plus")
    void idsOfTheWholeResult() {
        var treasurer = openSession("TREASURER");
        var browser = treasurer.browser();
        var cash = account(browser, "Coffre", "CASH", 10000);
        var taxi = id(record(browser, expense(cash, 500, "Taxi", receipt(browser))));
        record(browser, income(cash, 100, "Don"));

        var ids = json(expected(browser.get(LIST + "/ids?tab=EXPENSE"), HttpStatus.OK))
                .get("ids");
        assertThat(ids).hasSize(1);
        assertThat(ids.get(0).asString()).isEqualTo(taxi.toString());

        manyIncomes(cash, treasurer.id(), 10_000);
        expected(browser.get(LIST + "/ids"), HttpStatus.UNPROCESSABLE_CONTENT);
        expected(browser.get(LIST + "/ids?tab=PENDING"), HttpStatus.OK);
    }
}
